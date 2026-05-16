import os
import sqlite3
from flask import Flask, request, render_template, redirect, url_for, session, jsonify, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
import datetime
import logging # Import logging module for better error handling

app = Flask(__name__)
# IMPORTANT: Replace with a secure, randomly generated secret key in a production environment.
# You can generate one using `os.urandom(24)` in a Python console.
app.secret_key = os.environ.get('FLASK_SECRET_KEY', 'your_super_secret_default_key_here_please_change_this!') 
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['ALLOWED_EXTENSIONS'] = {'png', 'jpg', 'jpeg', 'gif', 'mp4', 'webm', 'ogg'}

# Configure logging for better error visibility
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# Ensure the upload folder exists
if not os.path.exists(app.config['UPLOAD_FOLDER']):
    os.makedirs(app.config['UPLOAD_FOLDER'])

# Database setup
def init_db():
    conn = None
    try:
        # Check if database exists and is valid
        if os.path.exists('scheduler.db'):
            try:
                conn = sqlite3.connect('scheduler.db')
                conn.execute('PRAGMA integrity_check')
                conn.close()
                conn = None
            except sqlite3.DatabaseError:
                # Database is corrupted, delete it
                app.logger.warning("Database file is corrupted. Deleting and recreating...")
                try:
                    os.remove('scheduler.db')
                except PermissionError:
                    app.logger.warning("Could not delete corrupted database file (file is locked). Will attempt to continue with recovery.")
                    # Try to rename the corrupted file instead
                    try:
                        os.rename('scheduler.db', 'scheduler.db.corrupted')
                        app.logger.info("Renamed corrupted database file to scheduler.db.corrupted")
                    except Exception as e:
                        app.logger.error(f"Could not rename corrupted database file: {e}")
        
        conn = sqlite3.connect('scheduler.db')
        c = conn.cursor()
        # Create users table
        c.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                email TEXT NOT NULL UNIQUE,
                password TEXT NOT NULL
            )
        ''')
        # Create content table
        c.execute('''
                CREATE TABLE IF NOT EXISTS content (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT,  -- Add this line for the description field
                    platform TEXT NOT NULL,
                    content_type TEXT NOT NULL,
                    status TEXT NOT NULL,
                    publish_date TEXT,
                    publish_time TEXT,
                    tags TEXT,
                    media_url TEXT,
                    is_idea BOOLEAN NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users (id)
                )
            ''')
        conn.commit()
        app.logger.info("Database initialized successfully.")
    except sqlite3.Error as e:
        app.logger.error(f"Error initializing database: {e}")
    finally:
        if conn:
            conn.close()

init_db() # Initialize the database when the app starts

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in app.config['ALLOWED_EXTENSIONS']

# Helper function to get database connection
def get_db_connection():
    conn = sqlite3.connect('scheduler.db')
    conn.row_factory = sqlite3.Row # This allows accessing columns by name
    return conn

# Routes
@app.route('/')
def index():
    user_data = None # Initialize user_data to None
    if 'user_id' in session:
        user_id = session['user_id']
        conn = get_db_connection()
        user = conn.execute('SELECT username FROM users WHERE id = ?', (user_id,)).fetchone()
        conn.close()
        if user:
            # Using dictionary access for row_factory
            user_data = {'username': user['username']}
    return render_template('index.html', user=user_data) # Always pass user_data

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form['username']
        password = request.form['password']
        
        conn = get_db_connection()
        user = conn.execute('SELECT * FROM users WHERE username = ?', (username,)).fetchone()
        conn.close()

        if user and check_password_hash(user['password'], password): # Using dictionary access for password
            session['user_id'] = user['id'] # Using dictionary access for id
            return redirect(url_for('index'))
        return render_template('login.html', error='Invalid username or password')

    return render_template('login.html')

@app.route('/signup', methods=['GET', 'POST'])
def signup():
    if request.method == 'POST':
        username = request.form['username']
        email = request.form['email']
        password = request.form['password']
        
        hashed_password = generate_password_hash(password, method='pbkdf2:sha256')

        conn = None
        try:
            conn = get_db_connection()
            conn.execute('INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
                         (username, email, hashed_password))
            conn.commit()
            # Fetch the ID of the newly created user
            user_id = conn.execute('SELECT id FROM users WHERE username = ?', (username,)).fetchone()['id']
            session['user_id'] = user_id
            return redirect(url_for('index'))
        except sqlite3.IntegrityError:
            return render_template('signup.html', error='Username or email already exists')
        except Exception as e:
            app.logger.error(f"Error during signup: {e}")
            return render_template('signup.html', error='An unexpected error occurred. Please try again.')
        finally:
            if conn:
                conn.close()

    return render_template('signup.html')

@app.route('/profile', methods=['GET', 'POST'])
def profile():
    if 'user_id' not in session:
        return redirect(url_for('login'))

    user_id = session['user_id']
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()

    if request.method == 'POST':
        username = request.form['username']
        email = request.form['email']
        password = request.form['password']

        try:
            if password:
                hashed_password = generate_password_hash(password, method='pbkdf2:sha256')
                conn.execute('UPDATE users SET username = ?, email = ?, password = ? WHERE id = ?',
                             (username, email, hashed_password, user_id))
            else:
                conn.execute('UPDATE users SET username = ?, email = ? WHERE id = ?',
                             (username, email, user_id))
            conn.commit()
            conn.close()
            # Fetch updated user data to display
            updated_user = {'username': username, 'email': email}
            return render_template('profile.html', user=updated_user, success='Profile updated successfully')
        except sqlite3.IntegrityError:
            conn.close()
            # Use original user data for error display
            return render_template('profile.html', user={'username': user['username'], 'email': user['email']}, error='Username or email already exists')
        except Exception as e:
            app.logger.error(f"Error updating profile for user {user_id}: {e}")
            conn.close()
            return render_template('profile.html', user={'username': user['username'], 'email': user['email']}, error='An unexpected error occurred. Please try again.')

    conn.close()
    return render_template('profile.html', user={'username': user['username'], 'email': user['email']})

@app.route('/logout')
def logout():
    session.pop('user_id', None)
    return redirect(url_for('index'))

@app.route('/api/content', methods=['GET'])
def get_content():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    user_id = session['user_id']
    conn = get_db_connection()
    rows = conn.execute('SELECT * FROM content WHERE user_id = ?', (user_id,)).fetchall()
    conn.close()

    content_list = []
    for row in rows:
        content_list.append({
            'id': row['id'],
            'user_id': row['user_id'],
            'title': row['title'],
            'description': row['description'], # Add this line
            'platform': row['platform'],
            'content_type': row['content_type'],
            'status': row['status'],
            'publish_date': row['publish_date'],
            'publish_time': row['publish_time'],
            'tags': row['tags'],
            'media_url': row['media_url'],
            'is_idea': bool(row['is_idea']) # SQLite stores BOOLEAN as INTEGER (0 or 1)
        })
    return jsonify(content_list)

@app.route('/add', methods=['POST'])
def add_content():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    user_id = session['user_id']
    title = request.form.get('title')
    description = request.form.get('description', '') # Add this line
    platform = request.form.get('platform')
    content_type = request.form.get('content_type')
    # Use 'status' directly from the form for both regular content and ideas
    status = request.form.get('status') 
    publish_date = request.form.get('publish_date', '')
    publish_time = request.form.get('publish_time', '')
    tags = request.form.get('tags', '')
    # Ensure 'is_idea' is correctly converted to boolean from string 'true'/'false'
    is_idea = request.form.get('is_idea') == 'true' 

    # Basic validation for required fields
    if not all([title, platform, content_type, status]):
        return jsonify({'error': 'Missing required content fields (title, platform, content_type, status)'}), 400

    # Handle file upload
    media_url = None
    if 'media_file' in request.files:
        file = request.files['media_file']
        if file and allowed_file(file.filename):
            filename = secure_filename(file.filename)
            timestamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
            filename = f"{timestamp}_{filename}"
            file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            try:
                file.save(file_path)
                media_url = f"/{app.config['UPLOAD_FOLDER']}/{filename}"
            except Exception as e:
                app.logger.error(f"Error saving uploaded file {filename}: {e}")
                return jsonify({'error': 'Failed to save media file.'}), 500
        elif file and file.filename != '': # If file exists but is not allowed
            return jsonify({'error': 'File type not allowed'}), 400


    conn = None
    try:
        conn = get_db_connection()
        conn.execute('''
            INSERT INTO content (user_id, title, description, platform, content_type, status, publish_date, publish_time, tags, media_url, is_idea)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (user_id, title, description, platform, content_type, status, publish_date or None, publish_time or None, tags, media_url, is_idea))
        conn.commit()
        
        # Fetch the newly added content to return to frontend
        new_content_id = conn.execute('SELECT last_insert_rowid()').fetchone()[0]
        new_content = conn.execute('SELECT * FROM content WHERE id = ?', (new_content_id,)).fetchone()
        
        # Format the new_content into a dictionary to send back
        if new_content:
            return jsonify({
                'id': new_content['id'],
                'user_id': new_content['user_id'],
                'title': new_content['title'],
                'description': new_content['description'], # Add this line
                'platform': new_content['platform'],
                'content_type': new_content['content_type'],
                'status': new_content['status'],
                'publish_date': new_content['publish_date'],
                'publish_time': new_content['publish_time'],
                'tags': new_content['tags'],
                'media_url': new_content['media_url'],
                'is_idea': bool(new_content['is_idea'])
            }), 201 # Return 201 Created for successful addition
        else:
            return jsonify({'message': 'Content added successfully, but failed to retrieve new item.'}), 201
    except Exception as e:
        app.logger.error(f"Error adding content for user {user_id}: {e}")
        return jsonify({'error': 'Failed to add content due to an internal server error.'}), 500
    finally:
        if conn:
            conn.close()

@app.route('/update', methods=['POST'])
def update_content():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    content_id = request.form.get('id')
    if not content_id:
        return jsonify({'error': 'Content ID is required for update'}), 400

    user_id = session['user_id']
    conn = get_db_connection()

    # Fetch existing content data
    existing_content = conn.execute('SELECT * FROM content WHERE id = ? AND user_id = ?', (content_id, user_id)).fetchone()
    if not existing_content:
        conn.close()
        return jsonify({'error': 'Content not found or unauthorized'}), 404

    # Map existing data to a dictionary for easier access
    current_data = {key: existing_content[key] for key in existing_content.keys()}

    # Update fields only if they are present in the request form
    title = request.form.get('title', current_data['title'])
    description = request.form.get('description', current_data['description']) # Add this line
    platform = request.form.get('platform', current_data['platform'])
    content_type = request.form.get('content_type', current_data['content_type'])
    
    # Use 'status' directly from the form. Frontend should send the correct status regardless of idea or not.
    status = request.form.get('status', current_data['status']) 

    publish_date = request.form.get('publish_date', current_data['publish_date'])
    publish_time = request.form.get('publish_time', current_data['publish_time'])
    tags = request.form.get('tags', current_data['tags'])
    
    # Convert 'is_idea' from string 'true'/'false' to Python boolean
    is_idea_str = request.form.get('is_idea')
    is_idea = True if is_idea_str == 'true' else (False if is_idea_str == 'false' else current_data['is_idea'])

    # Handle clearing media (if clear_media_file parameter is present and 'true')
    clear_media = request.form.get('clear_media_file') == 'true'

    media_url = current_data['media_url']
    if clear_media:
        if media_url and os.path.exists(media_url.lstrip('/')):
            try:
                os.remove(media_url.lstrip('/'))
                app.logger.info(f"Deleted old media file: {media_url}")
            except OSError as e:
                app.logger.error(f"Error deleting old media file {media_url}: {e}")
        media_url = None # Set media_url to None after clearing

    # Handle new media file upload
    if 'media_file' in request.files and request.files['media_file'].filename != '':
        file = request.files['media_file']
        if file and allowed_file(file.filename):
            # Delete old media file if a new one is being uploaded (and it wasn't already cleared)
            if media_url and os.path.exists(media_url.lstrip('/')):
                try:
                    os.remove(media_url.lstrip('/'))
                    app.logger.info(f"Deleted old media file before new upload: {media_url}")
                except OSError as e:
                    app.logger.error(f"Error deleting old media file {media_url} during new upload: {e}")
            
            filename = secure_filename(file.filename)
            timestamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
            filename = f"{timestamp}_{filename}"
            file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            try:
                file.save(file_path)
                media_url = f"/{app.config['UPLOAD_FOLDER']}/{filename}"
                app.logger.info(f"New media file uploaded: {media_url}")
            except Exception as e:
                app.logger.error(f"Error saving new media file {filename}: {e}")
                conn.close()
                return jsonify({'error': 'Failed to save new media file.'}), 500
        elif file and file.filename != '': # If file exists but is not allowed
            conn.close()
            return jsonify({'error': 'New media file type not allowed'}), 400


    try:
        conn.execute('''
            UPDATE content
            SET title = ?, description = ?, platform = ?, content_type = ?, status = ?, publish_date = ?, publish_time = ?, tags = ?, media_url = ?, is_idea = ?
            WHERE id = ? AND user_id = ?
        ''', (title, description, platform, content_type, status, publish_date or None, publish_time or None, tags, media_url, is_idea, content_id, user_id))
        conn.commit()

        # Fetch the updated content and return it to the frontend
        updated_content = conn.execute('SELECT * FROM content WHERE id = ?', (content_id,)).fetchone()
        
        if updated_content:
            return jsonify({
                'id': updated_content['id'],
                'user_id': updated_content['user_id'],
                'title': updated_content['title'],
                'description': updated_content['description'], # Add this line
                'platform': updated_content['platform'],
                'content_type': updated_content['content_type'],
                'status': updated_content['status'],
                'publish_date': updated_content['publish_date'],
                'publish_time': updated_content['publish_time'],
                'tags': updated_content['tags'],
                'media_url': updated_content['media_url'],
                'is_idea': bool(updated_content['is_idea'])
            }), 200 # Return 200 OK for successful update
        else:
            return jsonify({'message': 'Content updated successfully, but failed to retrieve updated item.'}), 200

    except Exception as e:
        # Log the actual error for server-side debugging
        app.logger.error(f"Error updating content ID {content_id} for user {user_id}: {e}")
        # Return a generic error message to the client for security
        return jsonify({'error': 'Failed to update content due to an internal server error.'}), 500
    finally:
        if conn:
            conn.close()


@app.route('/delete/<int:content_id>', methods=['DELETE'])
def delete_content(content_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    user_id = session['user_id']
    conn = get_db_connection()
    
    content = conn.execute('SELECT media_url FROM content WHERE id = ? AND user_id = ?', (content_id, user_id)).fetchone()
    if not content:
        conn.close()
        return jsonify({'error': 'Content not found or unauthorized'}), 404

    media_url_to_delete = content['media_url']
    if media_url_to_delete and os.path.exists(media_url_to_delete.lstrip('/')):
        try:
            os.remove(media_url_to_delete.lstrip('/'))
            app.logger.info(f"Deleted media file: {media_url_to_delete}")
        except OSError as e:
            app.logger.error(f"Error deleting media file {media_url_to_delete}: {e}")
            # Continue with database deletion even if file deletion fails

    try:
        conn.execute('DELETE FROM content WHERE id = ? AND user_id = ?', (content_id, user_id))
        conn.commit()
        return jsonify({'message': 'Content deleted successfully'}), 200 # Return 200 OK for successful deletion
    except Exception as e:
        app.logger.error(f"Error deleting content ID {content_id} for user {user_id}: {e}")
        return jsonify({'error': 'Failed to delete content due to an internal server error.'}), 500
    finally:
        if conn:
            conn.close()

@app.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)


# Health check endpoint for readiness/liveness (used by splash screen polling)
@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok'}), 200

if __name__ == '__main__':
    # When running in debug mode, changes will automatically reload.
    # For production, set debug=False and use a production WSGI server (e.g., Gunicorn, uWSGI)
    is_production = os.environ.get('FLASK_ENV') == 'production'
    app.run(debug=not is_production, host='0.0.0.0', port=int(os.environ.get('PORT', 5000)))
