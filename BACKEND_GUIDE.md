# Backend (Flask/Python) Functions Guide - Interview Preparation

## Overview
This is a **Content Scheduler Flask backend** that manages:
- **User Authentication** (signup, login, profile updates)
- **Database Operations** (SQLite CRUD)
- **API Endpoints** for frontend communication
- **File Upload & Storage** management
- **Security** (password hashing, session management, SQL injection prevention)

---

## 📋 Table of Functions by Category

### Initialization & Setup
1. `init_db()` - Database initialization
2. `allowed_file(filename)` - File validation
3. `get_db_connection()` - Database helper

### Authentication Routes
4. `index()` - Home page route
5. `login()` - User login route
6. `signup()` - User registration route
7. `profile()` - User profile management
8. `logout()` - User session termination

### Content Management API Routes
9. `get_content()` - Fetch user's content (GET /api/content)
10. `add_content()` - Create new content (POST /add)
11. `update_content()` - Edit existing content (POST /update)
12. `delete_content()` - Delete content (DELETE /delete/<id>)

### File Serving
13. `uploaded_file(filename)` - Serve uploaded media files

---

## 🔍 DETAILED FUNCTION BREAKDOWN

### 1. **init_db()** - Lines 25-57
**Purpose:** Creates database tables on application startup

**Logic:**
```python
def init_db():
    conn = None  # Initialize connection variable
    try:
        conn = sqlite3.connect('scheduler.db')  # Connect to SQLite database
        c = conn.cursor()                        # Create cursor for executing SQL
        
        # Create users table
        c.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,       # Auto-incrementing primary key
                username TEXT NOT NULL UNIQUE,              # Unique username (prevents duplicates)
                email TEXT NOT NULL UNIQUE,                 # Unique email (prevents duplicates)
                password TEXT NOT NULL                      # Hashed password (never plain text)
            )
        ''')
        
        # Create content table
        c.execute('''
            CREATE TABLE IF NOT EXISTS content (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,                   # Foreign key reference to users
                title TEXT NOT NULL,
                description TEXT,
                platform TEXT NOT NULL,                     # e.g., Instagram, Twitter
                content_type TEXT NOT NULL,                 # e.g., Post, Reel, Story
                status TEXT NOT NULL,                       # e.g., Draft, Pending, Published
                publish_date TEXT,
                publish_time TEXT,
                tags TEXT,
                media_url TEXT,
                is_idea BOOLEAN NOT NULL,                   # 0=false, 1=true in SQLite
                FOREIGN KEY (user_id) REFERENCES users (id) # Links to users table
            )
        ''')
        conn.commit()  # Commit changes to database
        app.logger.info("Database initialized successfully.")
    except sqlite3.Error as e:
        app.logger.error(f"Error initializing database: {e}")  # Log error if any
    finally:
        if conn:
            conn.close()  # Always close connection, even if error occurred
```

**Interview Explanation:**
- *"This function creates two tables when the app starts: users and content"*
- *"I use CREATE TABLE IF NOT EXISTS so it only creates tables once, not every time the app runs"*
- *"Key design decisions:"*
  - *AUTOINCREMENT ID: auto-generated unique identifier*
  - *UNIQUE constraints on username/email: prevents duplicate accounts*
  - *FOREIGN KEY: links content to users (data integrity)*
  - *BOOLEAN stored as INTEGER in SQLite (0=false, 1=true)*
- *"Try-except-finally pattern ensures database connection closes properly"*
- **Security Note:** Never store plain text passwords - only hashed versions

---

### 2. **allowed_file(filename)** - Lines 59-60
**Purpose:** Validates uploaded file types

**Logic:**
```python
def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in app.config['ALLOWED_EXTENSIONS']
```

**Breakdown:**
- `'.' in filename` - Check if filename has an extension
- `filename.rsplit('.', 1)[1]` - Extract file extension (rsplit splits from right, [1] gets last part)
- `.lower()` - Convert to lowercase for case-insensitive comparison
- `in app.config['ALLOWED_EXTENSIONS']` - Check against whitelist: {png, jpg, jpeg, gif, mp4, webm, ogg}

**Interview Explanation:**
- *"This validates file uploads to prevent malicious files"*
- *"I check: 1) Does it have an extension? 2) Is the extension in our whitelist?"*
- *"Using rsplit('.', 1)[1] safely extracts extension even if filename has dots"*
- *"Convert to lowercase so .JPG and .jpg are treated the same"*
- **Example:** allowed_file('photo.jpg') → True, allowed_file('malware.exe') → False

---

### 3. **get_db_connection()** - Lines 62-65
**Purpose:** Helper function for database connections

**Logic:**
```python
def get_db_connection():
    conn = sqlite3.connect('scheduler.db')  # Open database file
    conn.row_factory = sqlite3.Row           # Access columns by name, not index
    return conn
```

**Interview Explanation:**
- *"This is a helper function I use everywhere to get consistent database connections"*
- *"row_factory = sqlite3.Row is important: it lets me access columns by name like row['username'] instead of row[0]"*
- *"This improves code readability and prevents index-related bugs"*
- **Benefits:** DRY principle (Don't Repeat Yourself), consistency, easier maintenance

---

### 4. **index()** - Lines 68-78
**Purpose:** Home page route that checks if user is logged in

**Logic:**
```python
@app.route('/')
def index():
    user_data = None  # Default: no user logged in
    if 'user_id' in session:                                    # Check if user_id in session
        user_id = session['user_id']
        conn = get_db_connection()
        user = conn.execute('SELECT username FROM users WHERE id = ?', (user_id,)).fetchone()
        conn.close()
        if user:
            user_data = {'username': user['username']}         # Set user data if found
    return render_template('index.html', user=user_data)       # Always pass user (can be None)
```

**Interview Explanation:**
- *"This is the homepage. It checks if a user is logged in by looking for user_id in the session"*
- *"If user_id exists, I fetch the username from database and pass it to the template"*
- *"The parameterized query (?) prevents SQL injection attacks"*
- *"If user is logged in, user={'username': '...'} is passed; if not, user=None is passed"*
- **Template Receives:** `user` can be None (not logged in) or dictionary with username (logged in)

---

### 5. **login()** - Lines 80-99
**Purpose:** User login with password verification

**Logic:**
```python
@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':                              # Form submitted
        username = request.form['username']                   # Get form data
        password = request.form['password']
        
        conn = get_db_connection()
        user = conn.execute('SELECT * FROM users WHERE username = ?', (username,)).fetchone()
        conn.close()

        # Check if user exists AND password matches (hash comparison)
        if user and check_password_hash(user['password'], password):
            session['user_id'] = user['id']                   # Set session (login)
            return redirect(url_for('index'))                 # Redirect to home
        return render_template('login.html', error='Invalid username or password')

    return render_template('login.html')                      # GET request: show form
```

**Interview Explanation:**
- *"This handles user login in two steps:"*
  1. *GET request: Show login form*
  2. *POST request: Process login attempt*
- *"Security features:"*
  - *Parameterized query prevents SQL injection*
  - *check_password_hash() compares plaintext password with stored hash (secure)*
  - *Generic error message "Invalid username or password" doesn't reveal which field was wrong*
- *"Session management: session['user_id'] persists login across requests"*
- *"Flask session is server-side and httponly cookie, not exposed to JavaScript"*

---

### 6. **signup()** - Lines 101-129
**Purpose:** User registration with account creation

**Logic:**
```python
@app.route('/signup', methods=['GET', 'POST'])
def signup():
    if request.method == 'POST':
        username = request.form['username']
        email = request.form['email']
        password = request.form['password']
        
        # Hash password before storing (CRITICAL for security)
        hashed_password = generate_password_hash(password, method='pbkdf2:sha256')

        conn = None
        try:
            conn = get_db_connection()
            # Insert new user with hashed password
            conn.execute('INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
                         (username, email, hashed_password))
            conn.commit()
            
            # Fetch the newly created user's ID
            user_id = conn.execute('SELECT id FROM users WHERE username = ?', (username,)).fetchone()['id']
            session['user_id'] = user_id                      # Auto-login after signup
            return redirect(url_for('index'))
        except sqlite3.IntegrityError:
            # Triggered if username or email already exists (UNIQUE constraint violated)
            return render_template('signup.html', error='Username or email already exists')
        except Exception as e:
            app.logger.error(f"Error during signup: {e}")
            return render_template('signup.html', error='An unexpected error occurred. Please try again.')
        finally:
            if conn:
                conn.close()

    return render_template('signup.html')                     # GET: show signup form
```

**Interview Explanation:**
- *"This creates a new user account with three key security measures:"*
  1. *Password hashing with PBKDF2-SHA256 (industry standard)*
  2. *Parameterized queries to prevent SQL injection*
  3. *UNIQUE constraints catch duplicate username/email*
- *"Error handling:"*
  - *IntegrityError: caught when username or email already exists*
  - *Generic Exception: catches unexpected errors and logs them*
- *"Auto-login: After signup, user is automatically logged in (good UX)"*
- *"Finally block ensures database connection is always closed"*

---

### 7. **profile()** - Lines 131-168
**Purpose:** View and update user profile information

**Logic:**
```python
@app.route('/profile', methods=['GET', 'POST'])
def profile():
    if 'user_id' not in session:
        return redirect(url_for('login'))                     # Protect route: require login

    user_id = session['user_id']
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()

    if request.method == 'POST':                              # Form submitted
        username = request.form['username']
        email = request.form['email']
        password = request.form['password']

        try:
            if password:                                       # Only update password if provided
                hashed_password = generate_password_hash(password, method='pbkdf2:sha256')
                conn.execute('UPDATE users SET username = ?, email = ?, password = ? WHERE id = ?',
                             (username, email, hashed_password, user_id))
            else:                                              # Skip password if empty (update other fields)
                conn.execute('UPDATE users SET username = ?, email = ? WHERE id = ?',
                             (username, email, user_id))
            conn.commit()
            conn.close()
            # Return success message with updated data
            updated_user = {'username': username, 'email': email}
            return render_template('profile.html', user=updated_user, success='Profile updated successfully')
        except sqlite3.IntegrityError:
            conn.close()
            return render_template('profile.html', user={'username': user['username'], 'email': user['email']}, error='Username or email already exists')
        except Exception as e:
            app.logger.error(f"Error updating profile for user {user_id}: {e}")
            conn.close()
            return render_template('profile.html', user={'username': user['username'], 'email': user['email']}, error='An unexpected error occurred. Please try again.')

    conn.close()
    return render_template('profile.html', user={'username': user['username'], 'email': user['email']})  # GET: show profile
```

**Interview Explanation:**
- *"This route is protected: only logged-in users can access it"*
- *"Two different SQL UPDATE statements:"*
  - *If password provided: UPDATE all three fields*
  - *If password empty: UPDATE only username and email (optional password change)*
- *"Security: Password is hashed before storing, never stored as plain text"*
- *"Error handling: Catch IntegrityError if trying to use existing username/email"*
- *"UX: Show success/error messages after update"*

---

### 8. **logout()** - Lines 170-172
**Purpose:** End user session

**Logic:**
```python
@app.route('/logout')
def logout():
    session.pop('user_id', None)              # Remove user_id from session
    return redirect(url_for('index'))         # Redirect to home
```

**Interview Explanation:**
- *"Simple and clean: removes user_id from session, ending the login"*
- *"session.pop('user_id', None) safely removes key without error if it doesn't exist"*
- *"Redirect to index page (which will now show as logged out)"*

---

### 9. **get_content()** - Lines 174-206
**Purpose:** API endpoint to fetch all content for logged-in user (GET /api/content)

**Logic:**
```python
@app.route('/api/content', methods=['GET'])
def get_content():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401        # Return 401 if not logged in

    user_id = session['user_id']
    conn = get_db_connection()
    # Fetch ALL content for this user
    rows = conn.execute('SELECT * FROM content WHERE user_id = ?', (user_id,)).fetchall()
    conn.close()

    content_list = []
    for row in rows:                                          # Convert each row to dictionary
        content_list.append({
            'id': row['id'],
            'user_id': row['user_id'],
            'title': row['title'],
            'description': row['description'],
            'platform': row['platform'],
            'content_type': row['content_type'],
            'status': row['status'],
            'publish_date': row['publish_date'],
            'publish_time': row['publish_time'],
            'tags': row['tags'],
            'media_url': row['media_url'],
            'is_idea': bool(row['is_idea'])                   # Convert SQLite INTEGER to Python boolean
        })
    return jsonify(content_list)                              # Return JSON array
```

**Interview Explanation:**
- *"This is a JSON API endpoint called by frontend to fetch all user's content"*
- *"Security: Check 'user_id' in session and filter by user_id in query (can't see other users' content)"*
- *"Returns 401 Unauthorized if user not logged in"*
- *"Conversion logic:"*
  - *Fetch all rows from database*
  - *Loop through each row and create dictionary*
  - *Convert is_idea: SQLite stores BOOLEAN as INTEGER (0 or 1), convert to Python bool*
- *"Return as JSON with jsonify() - automatically sets Content-Type: application/json"*

---

### 10. **add_content()** - Lines 208-289
**Purpose:** Create new content (POST /add)

**Logic:**
```python
@app.route('/add', methods=['POST'])
def add_content():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    user_id = session['user_id']
    # Extract form fields (with defaults for optional fields)
    title = request.form.get('title')
    description = request.form.get('description', '')         # Default empty string
    platform = request.form.get('platform')
    content_type = request.form.get('content_type')
    status = request.form.get('status')
    publish_date = request.form.get('publish_date', '')       # Optional for ideas
    publish_time = request.form.get('publish_time', '')       # Optional for ideas
    tags = request.form.get('tags', '')                       # Comma-separated
    is_idea = request.form.get('is_idea') == 'true'           # Frontend sends 'true'/'false' string

    # Validation: required fields
    if not all([title, platform, content_type, status]):
        return jsonify({'error': 'Missing required content fields (title, platform, content_type, status)'}), 400

    # Handle file upload
    media_url = None
    if 'media_file' in request.files:
        file = request.files['media_file']
        if file and allowed_file(file.filename):
            # Generate unique filename with timestamp to prevent collisions
            filename = secure_filename(file.filename)          # Sanitize filename
            timestamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')  # e.g., 20250128_143022
            filename = f"{timestamp}_{filename}"               # e.g., 20250128_143022_photo.jpg
            file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            try:
                file.save(file_path)                           # Save to disk
                media_url = f"/{app.config['UPLOAD_FOLDER']}/{filename}"  # Store relative path in DB
            except Exception as e:
                app.logger.error(f"Error saving uploaded file {filename}: {e}")
                return jsonify({'error': 'Failed to save media file.'}), 500
        elif file and file.filename != '':                     # File selected but not allowed
            return jsonify({'error': 'File type not allowed'}), 400

    # Insert content into database
    conn = None
    try:
        conn = get_db_connection()
        conn.execute('''
            INSERT INTO content (user_id, title, description, platform, content_type, status, publish_date, publish_time, tags, media_url, is_idea)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (user_id, title, description, platform, content_type, status, publish_date or None, publish_time or None, tags, media_url, is_idea))
        conn.commit()
        
        # Fetch the newly added content to return to frontend
        new_content_id = conn.execute('SELECT last_insert_rowid()').fetchone()[0]  # Get auto-increment ID
        new_content = conn.execute('SELECT * FROM content WHERE id = ?', (new_content_id,)).fetchone()
        
        # Format and return the newly created content
        if new_content:
            return jsonify({
                'id': new_content['id'],
                'user_id': new_content['user_id'],
                'title': new_content['title'],
                'description': new_content['description'],
                'platform': new_content['platform'],
                'content_type': new_content['content_type'],
                'status': new_content['status'],
                'publish_date': new_content['publish_date'],
                'publish_time': new_content['publish_time'],
                'tags': new_content['tags'],
                'media_url': new_content['media_url'],
                'is_idea': bool(new_content['is_idea'])
            }), 201                                            # 201 Created status
        else:
            return jsonify({'message': 'Content added successfully, but failed to retrieve new item.'}), 201
    except Exception as e:
        app.logger.error(f"Error adding content for user {user_id}: {e}")
        return jsonify({'error': 'Failed to add content due to an internal server error.'}), 500
    finally:
        if conn:
            conn.close()
```

**Interview Explanation:**
- *"This handles content creation with both content and media file upload"*
- *"Key features:"*
  1. *Requires login (user_id from session)*
  2. *Validates required fields (title, platform, content_type, status)*
  3. *Handles optional file upload*
  4. *Returns new content to frontend (optimistic update)*
- *"File upload security:"*
  - *secure_filename() removes dangerous characters from filename*
  - *Timestamp prefix (20250128_143022_) prevents filename collisions*
  - *allowed_file() validates file extension*
  - *File saved to disk, only path stored in database*
- *"Database: INSERT with parameterized query (prevents SQL injection)"*
- *"Return: 201 Created status code + full content object for frontend to use immediately"*
- *"Or/None logic: 'publish_date or None' converts empty string to NULL in database"*

---

### 11. **update_content()** - Lines 291-386
**Purpose:** Update existing content (POST /update)

**Logic:**
```python
@app.route('/update', methods=['POST'])
def update_content():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    content_id = request.form.get('id')
    if not content_id:
        return jsonify({'error': 'Content ID is required for update'}), 400

    user_id = session['user_id']
    conn = get_db_connection()

    # Verify user owns this content (authorization check)
    existing_content = conn.execute('SELECT * FROM content WHERE id = ? AND user_id = ?', (content_id, user_id)).fetchone()
    if not existing_content:
        conn.close()
        return jsonify({'error': 'Content not found or unauthorized'}), 404

    # Map existing data to dictionary for easier access
    current_data = {key: existing_content[key] for key in existing_content.keys()}

    # Get form fields, use existing values as defaults (partial update support)
    title = request.form.get('title', current_data['title'])
    description = request.form.get('description', current_data['description'])
    platform = request.form.get('platform', current_data['platform'])
    content_type = request.form.get('content_type', current_data['content_type'])
    status = request.form.get('status', current_data['status'])
    publish_date = request.form.get('publish_date', current_data['publish_date'])
    publish_time = request.form.get('publish_time', current_data['publish_time'])
    tags = request.form.get('tags', current_data['tags'])
    
    # Handle is_idea conversion (string 'true'/'false' from frontend)
    is_idea_str = request.form.get('is_idea')
    is_idea = True if is_idea_str == 'true' else (False if is_idea_str == 'false' else current_data['is_idea'])

    # Handle media clearing (delete old file)
    clear_media = request.form.get('clear_media_file') == 'true'
    media_url = current_data['media_url']
    if clear_media:
        if media_url and os.path.exists(media_url.lstrip('/')):
            try:
                os.remove(media_url.lstrip('/'))              # Delete file from disk
                app.logger.info(f"Deleted old media file: {media_url}")
            except OSError as e:
                app.logger.error(f"Error deleting old media file {media_url}: {e}")
        media_url = None                                       # Clear URL in DB

    # Handle new media file upload
    if 'media_file' in request.files and request.files['media_file'].filename != '':
        file = request.files['media_file']
        if file and allowed_file(file.filename):
            # Delete old file if exists and wasn't already cleared
            if media_url and os.path.exists(media_url.lstrip('/')):
                try:
                    os.remove(media_url.lstrip('/'))
                    app.logger.info(f"Deleted old media file before new upload: {media_url}")
                except OSError as e:
                    app.logger.error(f"Error deleting old media file {media_url} during new upload: {e}")
            
            # Save new file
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
        elif file and file.filename != '':
            conn.close()
            return jsonify({'error': 'New media file type not allowed'}), 400

    # Update content in database
    try:
        conn.execute('''
            UPDATE content
            SET title = ?, description = ?, platform = ?, content_type = ?, status = ?, publish_date = ?, publish_time = ?, tags = ?, media_url = ?, is_idea = ?
            WHERE id = ? AND user_id = ?
        ''', (title, description, platform, content_type, status, publish_date or None, publish_time or None, tags, media_url, is_idea, content_id, user_id))
        conn.commit()

        # Fetch updated content to return to frontend
        updated_content = conn.execute('SELECT * FROM content WHERE id = ?', (content_id,)).fetchone()
        
        if updated_content:
            return jsonify({
                'id': updated_content['id'],
                'user_id': updated_content['user_id'],
                'title': updated_content['title'],
                'description': updated_content['description'],
                'platform': updated_content['platform'],
                'content_type': updated_content['content_type'],
                'status': updated_content['status'],
                'publish_date': updated_content['publish_date'],
                'publish_time': updated_content['publish_time'],
                'tags': updated_content['tags'],
                'media_url': updated_content['media_url'],
                'is_idea': bool(updated_content['is_idea'])
            }), 200                                           # 200 OK
        else:
            return jsonify({'message': 'Content updated successfully, but failed to retrieve updated item.'}), 200

    except Exception as e:
        app.logger.error(f"Error updating content ID {content_id} for user {user_id}: {e}")
        return jsonify({'error': 'Failed to update content due to an internal server error.'}), 500
    finally:
        if conn:
            conn.close()
```

**Interview Explanation:**
- *"This updates existing content with complex file handling"*
- *"Key security features:"*
  1. *Verify user owns the content: `WHERE id = ? AND user_id = ?` (can't modify others' content)*
  2. *Parameterized query (prevents SQL injection)*
  3. *Validate new file type with allowed_file()*
- *"Partial update support: Use existing value as default if field not provided"*
- *"File handling:"*
  - *clear_media_file parameter: delete old file*
  - *New media_file: delete old file if exists, save new file*
  - *Handles edge case of clearing media while uploading new media*
  - *Deletes files from disk, updates only path in database*
- *"Return: Updated content object for frontend to update UI"*

---

### 12. **delete_content()** - Lines 388-412
**Purpose:** Delete content and associated media file (DELETE /delete/<id>)

**Logic:**
```python
@app.route('/delete/<int:content_id>', methods=['DELETE'])
def delete_content(content_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    user_id = session['user_id']
    conn = get_db_connection()
    
    # Verify user owns this content
    content = conn.execute('SELECT media_url FROM content WHERE id = ? AND user_id = ?', (content_id, user_id)).fetchone()
    if not content:
        conn.close()
        return jsonify({'error': 'Content not found or unauthorized'}), 404

    media_url_to_delete = content['media_url']
    # Delete file from disk if exists
    if media_url_to_delete and os.path.exists(media_url_to_delete.lstrip('/')):
        try:
            os.remove(media_url_to_delete.lstrip('/'))        # Delete file
            app.logger.info(f"Deleted media file: {media_url_to_delete}")
        except OSError as e:
            app.logger.error(f"Error deleting media file {media_url_to_delete}: {e}")
            # Note: Continue with DB deletion even if file deletion fails

    try:
        # Delete from database
        conn.execute('DELETE FROM content WHERE id = ? AND user_id = ?', (content_id, user_id))
        conn.commit()
        return jsonify({'message': 'Content deleted successfully'}), 200  # 200 OK
    except Exception as e:
        app.logger.error(f"Error deleting content ID {content_id} for user {user_id}: {e}")
        return jsonify({'error': 'Failed to delete content due to an internal server error.'}), 500
    finally:
        if conn:
            conn.close()
```

**Interview Explanation:**
- *"This deletes content and cleans up associated media files"*
- *"Two-step deletion:"*
  1. *Delete media file from disk (cleanup)*
  2. *Delete database record*
- *"Security: Verify user owns content with `WHERE id = ? AND user_id = ?`"*
- *"Error handling:"*
  - *If media file deletion fails, still delete database record (graceful degradation)*
  - *Log errors for debugging*
  - *Return error status if database deletion fails*
- *"lstrip('/') removes leading slash from path for correct file system operation"*

---

### 13. **uploaded_file()** - Lines 414-415
**Purpose:** Serve uploaded media files to frontend

**Logic:**
```python
@app.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)
```

**Interview Explanation:**
- *"This serves uploaded images and videos to the browser"*
- *"send_from_directory() securely serves files from 'uploads' folder"*
- *"URL example: /uploads/20250128_143022_photo.jpg"*
- *"Security: Only serves from UPLOAD_FOLDER, prevents directory traversal attacks"*

---

## 🔑 Key Python/Flask Concepts

### **request.form vs request.files**
```python
title = request.form.get('title')           # Form field (text)
file = request.files.get('media_file')      # File upload
```

### **Session Management**
```python
if 'user_id' in session:                    # Check if logged in
    user_id = session['user_id']            # Get user ID
session['user_id'] = user_id                # Set session after login
session.pop('user_id', None)                # Remove session (logout)
```

### **Database Operations**
```python
# SELECT (fetch single)
user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()

# SELECT (fetch multiple)
rows = conn.execute('SELECT * FROM content WHERE user_id = ?', (user_id,)).fetchall()

# INSERT
conn.execute('INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
             (username, email, hashed_password))
conn.commit()

# UPDATE
conn.execute('UPDATE users SET username = ?, email = ? WHERE id = ?',
             (username, email, user_id))
conn.commit()

# DELETE
conn.execute('DELETE FROM content WHERE id = ? AND user_id = ?', (content_id, user_id))
conn.commit()

# Get last insert ID
last_id = conn.execute('SELECT last_insert_rowid()').fetchone()[0]
```

### **HTTP Status Codes Used**
```python
200 OK                  # Successful GET, POST, UPDATE
201 Created            # Successful creation of new resource
400 Bad Request        # Client error (missing required fields)
401 Unauthorized       # User not logged in
404 Not Found          # Resource doesn't exist
500 Server Error       # Unexpected server error
```

### **jsonify() vs render_template()**
```python
return jsonify({'error': 'Unauthorized'})           # Returns JSON for API
return render_template('login.html', error='...')   # Returns HTML page
```

### **Parameterized Queries (SQL Injection Prevention)**
```python
# ✅ SAFE: Parameter replaces with ?
conn.execute('SELECT * FROM users WHERE username = ?', (username,))

# ❌ DANGEROUS: String formatting (SQL injection risk)
conn.execute(f'SELECT * FROM users WHERE username = "{username}"')
```

---

## 🎯 Interview Q&A Preparation

### Q1: "Walk me through what happens when a user signs up"

**Answer:**
1. User fills signup form (username, email, password) and clicks signup
2. Flask route `@app.route('/signup', methods=['POST'])` is triggered
3. Extract form data: username, email, password
4. Hash password with `generate_password_hash(password, method='pbkdf2:sha256')`
5. Try to INSERT into users table with `conn.execute(...)`
6. If IntegrityError: username or email already exists (UNIQUE constraint)
7. If success: Fetch new user's ID with `last_insert_rowid()`
8. Set session['user_id'] = user_id (auto-login)
9. Commit database changes with `conn.commit()`
10. Redirect to index (home page, now logged in)

---

### Q2: "How do you prevent SQL injection attacks?"

**Answer:**
- *"I use parameterized queries (also called prepared statements) throughout the code"*
- *"Instead of:"* `"SELECT * FROM users WHERE username = '" + username + "'"`
- *"I use:"* `"SELECT * FROM users WHERE username = ?"` with `(username,)` as separate parameter
- *"Flask's sqlite3 library automatically escapes the parameters, preventing malicious SQL injection"*
- *"Example attack prevented:"* If username = `"' OR '1'='1`, it's treated as literal string, not SQL code

---

### Q3: "How do you handle file uploads securely?"

**Answer:**
- *"Three security measures:"*
  1. *Validate file type: allowed_file() checks extension against whitelist*
  2. *Sanitize filename: secure_filename() removes dangerous characters*
  3. *Unique filename: Add timestamp prefix to prevent collisions and overwriting*
- *"Example: photo.jpg → 20250128_143022_photo.jpg"*
- *"Store only relative path in database, not file content"*
- *"Save files to uploads/ folder, served via secure send_from_directory() route"*

---

### Q4: "Explain the user authorization check in update_content"

**Answer:**
- *"I check ownership before allowing update:"* 
  ```python
  WHERE id = ? AND user_id = ?
  ```
- *"This ensures user can only update their own content"*
- *"If query returns no results, return 404 Unauthorized"*
- *"Without this, user A could update user B's content by guessing their content ID"*

---

### Q5: "How do you handle database errors gracefully?"

**Answer:**
- *"Use try-except-finally pattern for database operations"*
- *"Try block: Execute database operations"*
- *"Except sqlite3.IntegrityError: Catch duplicate username/email errors with user-friendly message"*
- *"Except Exception: Catch unexpected errors, log them for debugging, show generic error to user"*
- *"Finally block: Always close database connection, even if error occurred"*
- *"Example: Don't expose database error messages to user (security); log them server-side"*

---

### Q6: "How do you differentiate between ideas and regular content?"

**Answer:**
- *"I use is_idea BOOLEAN field in content table"*
- *"Ideas:"* is_idea=true, status = 'New Idea'/'Brainstorming'/etc., NO publish_date/time
- *"Regular content:"* is_idea=false, status = 'Draft'/'Pending'/'Scheduled'/etc., HAS publish_date/time
- *"Frontend enforces this with conditional field visibility"*
- *"Backend validates in form submission"*

---

### Q7: "Explain the file deletion logic when updating content"

**Answer:**
- *"Three scenarios:"*
  1. *User clears media: Delete old file from disk, set media_url to None*
  2. *User uploads new media: Delete old file (if exists), save new file, update path*
  3. *User doesn't change media: Keep old file, don't modify path*
- *"Key code: lstrip('/') removes leading slash for correct file system path"*
- *"Graceful degradation: If file deletion fails, still continue with database update"*

---

### Q8: "What's the difference between .fetchone() and .fetchall()?"

**Answer:**
- *".fetchone(): Returns single Row object or None"*
  - *Use when: Selecting by ID (should be unique) or when you expect max 1 result*
  - *Example: `user = cursor.execute(...).fetchone()`*
- *".fetchall(): Returns list of Row objects (can be empty)"*
  - *Use when: Selecting multiple rows with WHERE condition*
  - *Example: `rows = cursor.execute(...).fetchall()` → loop through results*

---

### Q9: "How do you return content to frontend after saving?"

**Answer:**
- *"After INSERT, I fetch the newly created content with its auto-increment ID"*
- *"Convert each field to correct type (especially is_idea: BOOLEAN)"*
- *"Return as JSON with jsonify() and 201 Created status code"*
- *"Frontend uses this data for optimistic update (immediate UI update without refetching)"*

---

### Q10: "Explain logging usage in your code"

**Answer:**
- *"I use app.logger for different severity levels:"*
  - *app.logger.info(): Success messages (database initialized, file deleted)"*
  - *app.logger.error(): Error messages (failed to save file, database error)"*
- *"Logged to console and can be piped to log files"*
- *"Helps with debugging in production without exposing errors to users"*
- *"Example: app.logger.error(f'Error saving file {filename}: {e}')"*

---

## 📊 Flow Diagrams

### **Signup Flow**
```
User submits signup form
    ↓
Extract: username, email, password
    ↓
Hash password with PBKDF2-SHA256
    ↓
Try INSERT into users table
    ├→ IntegrityError: Show "username/email exists"
    ├→ Exception: Show "unexpected error"
    ↓
Success: Get new user ID
    ↓
Set session['user_id']
    ↓
Redirect to index (logged in)
```

### **Content Creation Flow**
```
User submits content form
    ↓
Validate: title, platform, content_type, status exist
    ├→ Missing: Return 400 Bad Request
    ↓
If media file:
    ├→ Check allowed_file()
    ├→ Sanitize filename with secure_filename()
    ├→ Add timestamp prefix
    ├→ Save to disk
    ├→ Store path in database
    ↓
INSERT into content table (parameterized query)
    ↓
Success: Fetch new content with last_insert_rowid()
    ↓
Return 201 Created + content object
```

### **Update Content Flow**
```
User submits edit form
    ↓
Validate user owns content (WHERE id AND user_id)
    ├→ Not found: Return 404
    ↓
Handle file changes:
    ├→ Clear media: Delete old file from disk
    ├→ New media: Delete old, save new
    ├→ No change: Keep old
    ↓
UPDATE content table
    ↓
Fetch updated content
    ↓
Return 200 OK + updated content object
```

---

## 🎓 Key Patterns to Highlight

1. **Try-Except-Finally** - Always close resources
2. **Parameterized Queries** - Prevent SQL injection
3. **Session Management** - User authentication
4. **Authorization Checks** - Verify ownership before CRUD
5. **Graceful Error Handling** - User-friendly messages
6. **Logging** - Debug without exposing errors
7. **HTTP Status Codes** - Proper REST responses
8. **File Security** - Validate, sanitize, timestamp, serve safely

