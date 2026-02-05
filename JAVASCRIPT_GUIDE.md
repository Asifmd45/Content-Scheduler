# JavaScript Functions Guide - Interview Preparation

## Overview
This is a **Content Scheduler web application** using **FullCalendar.js** for calendar management. The JavaScript handles frontend logic for CRUD operations, view switching, filtering, and UI interactions.

---

## 📋 Table of Functions by Category

### Data & State Management
1. `getIconHtml(type, value)`
2. `loadContent()`
3. `applyFilters()`

### API Communication
4. `fetchWithRetry(url, options, retries, delay)`
5. `saveContent(itemData)`

### UI Updates & Rendering
6. `updateViews()`
7. `updatePipelineTracker()`
8. `renderCalendarEvents(filteredContent)`
9. `renderListView(filteredContent)`
10. `renderTimelineView(filteredContent)`
11. `renderIdeasList()`
12. `createIdeaItemElement(idea)`

### Modal & Form Management
13. `openContentModal(item)`
14. `showActionModal(item)`
15. `showConfirmation(message, onConfirm)`
16. `showToast(message, type)`

### Event Handlers
17. `handleFormSubmit(e)`
18. `handleDeleteContent(id)`
19. `switchView(view)`
20. `addEventListenersToButtons(container)`

### Calendar
21. `initializeCalendar()`

### Global Variables & Setup
22. `DOMContentLoaded` Event Listener

---

## 🔍 DETAILED FUNCTION BREAKDOWN

### 1. **getIconHtml(type, value)** - Lines 44-52
**Purpose:** Returns FontAwesome icon HTML based on platform or content type

**Logic:**
```javascript
function getIconHtml(type, value) {
    let iconClass = '';
    if (type === 'platform') {
        iconClass = platformIcons[value] || platformIcons['Other'];  // Lookup icon from mapping
    } else if (type === 'contentType') {
        iconClass = contentTypeIcons[value] || contentTypeIcons['Other'];  // Default to 'Other' if not found
    }
    return `<i class="${iconClass}"></i>`;  // Return HTML string with icon
}
```

**Interview Explanation:**
- *"I use object mappings for icons (platformIcons and contentTypeIcons) where each platform/content type maps to a FontAwesome class"*
- *"The function looks up the icon class and returns HTML. If the value doesn't exist, it defaults to 'Other' icon for safety"*
- **Use case:** Display Instagram icon for Instagram platform, video icon for video content type, etc.

---

### 2. **fetchWithRetry(url, options, retries, delay)** - Lines 56-80
**Purpose:** Makes API requests with automatic retry logic for network resilience

**Logic:**
```javascript
async function fetchWithRetry(url, options, retries = 3, delay = 1000) {
    for (let i = 0; i < retries; i++) {                    // Loop up to 3 times
        try {
            const response = await fetch(url, options);    // Make request
            if (!response.ok) {                            // Check if response is successful
                const errorText = await response.text();   // Get error details
                let errorMessage = `HTTP error! Status: ${response.status}.`;
                try {
                    const errorJson = JSON.parse(errorText);  // Try to parse JSON error
                    if (errorJson.error) {
                        errorMessage += ` Details: ${errorJson.error}`;
                    }
                } catch (e) {
                    errorMessage += ` Details: ${errorText}`;  // Fall back to plain text
                }
                throw new Error(errorMessage);
            }
            return response;
        } catch (error) {
            console.error(`Fetch attempt ${i + 1} failed for ${url}:`, error);
            if (i === retries - 1) throw error;            // If last retry, throw error
            await new Promise(resolve => setTimeout(resolve, delay));  // Wait before retry
        }
    }
}
```

**Interview Explanation:**
- *"This is a **resilience pattern** I implemented. Network requests sometimes fail temporarily, so instead of giving up immediately, I retry 3 times with 1-second delays"*
- *"If the first request fails, it waits 1 second and tries again. This handles temporary network hiccups"*
- *"It also parses server error messages and returns meaningful error details to the user"*
- **Benefit:** More robust application that handles network issues gracefully

---

### 3. **showToast(message, type)** - Lines 83-97
**Purpose:** Shows temporary notification popup messages

**Logic:**
```javascript
function showToast(message, type) {
    const toastContainer = document.createElement('div');  // Create container
    toastContainer.className = `position-fixed bottom-0 end-0 p-3`;  // Fixed position
    toastContainer.style.zIndex = '1050';
    toastContainer.innerHTML = `
        <div class="toast align-items-center text-white bg-${type} border-0"...>
            <div class="toast-body">${message}</div>
            <button...>Close</button>
        </div>
    `;
    document.body.appendChild(toastContainer);            // Add to DOM
    const toast = new bootstrap.Toast(toastContainer.querySelector('.toast'), { delay: 3000 });
    toast.show();                                          // Show for 3 seconds
    toastContainer.addEventListener('hidden.bs.toast', () => toastContainer.remove());  // Cleanup
}
```

**Interview Explanation:**
- *"I create temporary notifications that appear in the bottom-right corner for 3 seconds, then auto-remove"*
- *"The type parameter determines color: 'success' = green, 'danger' = red, etc."*
- **Used for:** User feedback like "Content saved successfully!" or "Error deleting content"

---

### 4. **showConfirmation(message, onConfirm)** - Lines 100-129
**Purpose:** Shows a confirmation dialog before destructive actions

**Logic:**
```javascript
function showConfirmation(message, onConfirm) {
    const confirmModalEl = document.createElement('div');  // Create modal DOM
    confirmModalEl.className = 'modal fade';
    confirmModalEl.innerHTML = `
        <div class="modal-dialog modal-sm">
            <div class="modal-content">
                <div class="modal-body"><p>${message}</p></div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                    <button class="btn btn-danger confirm-btn">Confirm</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(confirmModalEl);
    const confirmModal = new bootstrap.Modal(confirmModalEl);
    confirmModalEl.querySelector('.confirm-btn').addEventListener('click', () => {
        onConfirm();                                        // Call the callback function
        confirmModal.hide();
    });
    confirmModalEl.addEventListener('hidden.bs.modal', () => confirmModalEl.remove());  // Cleanup
    confirmModal.show();
}
```

**Interview Explanation:**
- *"Before deleting content, I show a confirmation dialog. This is a **UX best practice** to prevent accidental deletions"*
- *"The function accepts a callback (onConfirm) that executes only when user clicks Confirm"*
- **Pattern:** This is a **closure pattern** - the onConfirm function "remembers" what to do when clicked

---

### 5. **loadContent()** - Lines 134-158
**Purpose:** Loads content from backend API and initializes views

**Logic:**
```javascript
async function loadContent() {
    try {
        const contentWrapper = document.querySelector('.content-wrapper');
        if (!contentWrapper) {                             // Check if user is logged in
            contentItems = [];
            return;
        }
        
        const response = await fetchWithRetry('/api/content', { method: 'GET' });  // API call
        const data = await response.json();                // Parse JSON response
        contentItems = data;                               // Store in global array
        
        updatePipelineTracker();                           // Update stats
        updateViews();                                     // Re-render all views
    } catch (error) {
        console.error('Error loading content:', error);
        showToast(`Failed to load content: ${error.message}`, 'danger');
        contentItems = [];                                 // Clear on error
    }
}
```

**Interview Explanation:**
- *"When the page loads, this function fetches all content from backend using async/await"*
- *"It stores the data in contentItems array, then updates all views to display it"*
- *"If there's an error, it shows a toast notification and sets contentItems to empty to prevent displaying broken data"*
- **Key Pattern:** Uses async/await instead of .then() callbacks for cleaner code

---

### 6. **applyFilters()** - Lines 161-189
**Purpose:** Filters content based on user selections (platform, status, date range)

**Logic:**
```javascript
function applyFilters() {
    const platformFilter = document.getElementById('platformFilter')?.value;  // Get filter values
    const statusFilter = document.getElementById('statusFilter')?.value;
    const dateStart = document.getElementById('dateStart')?.value;
    const dateEnd = document.getElementById('dateEnd')?.value;

    return contentItems.filter(item => {                  // Filter array
        if (item.is_idea) return false;                   // Skip ideas (they have separate section)
        
        let matches = true;
        if (platformFilter && platformFilter !== 'All Platforms' && item.platform !== platformFilter) 
            matches = false;
        if (statusFilter && statusFilter !== 'All Statuses' && item.status !== statusFilter) 
            matches = false;
        if (dateStart && item.publish_date) {
            const start = new Date(dateStart);
            const publish = new Date(item.publish_date);
            if (publish < start) matches = false;         // Date comparison
        }
        if (dateEnd && item.publish_date) {
            const end = new Date(dateEnd);
            const publish = new Date(item.publish_date);
            if (publish > end) matches = false;
        }
        return matches;
    });
}
```

**Interview Explanation:**
- *"This uses JavaScript's array.filter() method to return only items matching all selected filters"*
- *"I use short-circuit evaluation (&&) to avoid accessing null values with optional chaining (?)"*
- *"For date filtering, I convert strings to Date objects and compare them numerically"*
- **Key Logic:** Only returns items that pass ALL filter conditions (AND logic, not OR)

---

### 7. **updatePipelineTracker()** - Lines 192-206
**Purpose:** Updates status badges showing content count in each pipeline stage

**Logic:**
```javascript
function updatePipelineTracker() {
    const statuses = ['Draft', 'Pending', 'Scheduled', 'Published', 'Archived'];
    statuses.forEach(status => {
        const count = contentItems.filter(item => 
            item.status === status && !item.is_idea      // Count only non-idea content
        ).length;
        const step = document.querySelector(`.pipeline-tracker .step[data-status="${status}"]`);
        if (step) {
            step.classList.toggle('active', count > 0);  // Add 'active' class if count > 0
            const badge = step.querySelector(`#${status.toLowerCase()}Count`);
            if (badge) badge.textContent = count;         // Update badge number
        }
    });
}
```

**Interview Explanation:**
- *"This updates the pipeline visualization showing how many items are in each stage (Draft, Pending, etc.)"*
- *"I filter contentItems for each status, count them, then update the UI badge"*
- *"The 'active' class highlights stages that have content"*
- **Use Case:** Shows progress tracking like "3 items in Draft, 2 in Pending, 5 Published"

---

### 8. **updateViews()** - Lines 209-259
**Purpose:** Master function that decides which view to display based on active section

**Logic:**
```javascript
function updateViews() {
    const ideasSection = document.getElementById('ideas-section');
    const aboutSection = document.getElementById('about-section');
    const isIdeasSectionActive = ideasSection && !ideasSection.classList.contains('d-none');
    const isAboutSectionActive = aboutSection && !aboutSection.classList.contains('d-none');

    // Hide all main content views first
    document.querySelectorAll('.content-view').forEach(viewEl => viewEl.classList.add('d-none'));

    if (isIdeasSectionActive) {
        renderIdeasList();                                 // Show ideas
        if (ideasSection) ideasSection.classList.remove('d-none');
        if (currentViewDisplay) currentViewDisplay.style.display = 'none';  // Hide view badge
        const pipelineTrackerEl = document.querySelector('.pipeline-tracker');
        if (pipelineTrackerEl) pipelineTrackerEl.classList.add('d-none');  // Hide pipeline
    } else if (isAboutSectionActive) {
        if (aboutSection) aboutSection.classList.remove('d-none');
        if (currentViewDisplay) currentViewDisplay.style.display = 'none';
        const pipelineTrackerEl = document.querySelector('.pipeline-tracker');
        if (pipelineTrackerEl) pipelineTrackerEl.classList.add('d-none');
    } else {
        // Render the active content view (calendar, list, or timeline)
        const filteredContent = applyFilters();
        if (currentView === 'calendar') {
            document.getElementById('calendarView')?.classList.remove('d-none');
            if (calendar) {
                setTimeout(() => calendar.updateSize(), 10);  // Force calendar refresh
            }
            renderCalendarEvents(filteredContent);
        } else if (currentView === 'list') {
            document.getElementById('listView')?.classList.remove('d-none');
            renderListView(filteredContent);
        } else if (currentView === 'timeline') {
            document.getElementById('timelineView')?.classList.remove('d-none');
            renderTimelineView(filteredContent);
        }
        if (currentViewDisplay) currentViewDisplay.style.display = 'inline-block';
        const pipelineTrackerEl = document.querySelector('.pipeline-tracker');
        if (pipelineTrackerEl) pipelineTrackerEl.classList.remove('d-none');
    }
}
```

**Interview Explanation:**
- *"This is the **orchestrator function** that controls what the user sees based on which section they're in"*
- *"It first hides all views, then checks which section is active (Ideas, About, or View Style)"*
- *"If View Style is active, it renders the appropriate view (Calendar, List, or Timeline) with filtered content"*
- *"It also shows/hides supporting elements like the pipeline tracker and view badge"*
- **Key Insight:** Uses CSS classes (d-none) to show/hide elements - this is cleaner than manipulating innerHTML

---

### 9. **renderCalendarEvents(filteredContent)** - Lines 262-298
**Purpose:** Converts content items into calendar events and displays them on FullCalendar

**Logic:**
```javascript
function renderCalendarEvents(filteredContent) {
    if (!calendar) {
        console.warn('Calendar not initialized');
        return;
    }

    const events = filteredContent
        .filter(item => item.publish_date)                // Only items with dates
        .map(item => {
            // Assign color based on status
            let color = '#1E3A8A';                         // Default: Dark blue (Published)
            if (item.status === 'Draft') color = '#ff9500';     // Orange
            else if (item.status === 'Pending') color = '#ffcc00';  // Yellow
            else if (item.status === 'Scheduled') color = '#28a745'; // Green
            else if (item.status === 'Archived') color = '#6c757d';  // Gray

            // Build event title with icons
            const iconHtml = `${getIconHtml('platform', item.platform)} ${getIconHtml('contentType', item.content_type)}`;
            const eventTitleWithIcons = `<span class="fc-event-icons">${iconHtml}</span> ${item.title}`;

            return {
                id: item.id,
                title: eventTitleWithIcons,
                start: item.publish_date + (item.publish_time ? 'T' + item.publish_time : ''),  // ISO format
                backgroundColor: color,
                borderColor: color,
                textColor: (item.status === 'Pending') ? '#333' : '#fff',  // Dark text for yellow
                classNames: [`status-${item.status.toLowerCase().replace(/\s/g, '-')}`],
                extendedProps: item                        // Store full item data
            };
        });
    
    calendar.setOption('events', events);                 // Update calendar
}
```

**Interview Explanation:**
- *"I transform the content array into FullCalendar event format using .map()"*
- *"Each event gets a color based on its status: Orange=Draft, Yellow=Pending, Green=Scheduled, Blue=Published, Gray=Archived"*
- *"I combine date + time into ISO format (e.g., '2025-01-27T14:30')"*
- *"The extendedProps stores the original item so clicking on it retrieves all data"*
- **Key Pattern:** Separation of concerns - this only handles calendar rendering, not data fetching

---

### 10. **renderListView(filteredContent)** - Lines 301-360
**Purpose:** Renders content in kanban-style columns (Draft | Pending | Scheduled | Published | Archived)

**Logic:**
```javascript
function renderListView(filteredContent) {
    const statuses = ['Draft', 'Pending', 'Scheduled', 'Published', 'Archived'];
    const listContentDiv = document.getElementById('listContent');
    const noListContent = document.getElementById('noListContent');

    listContentDiv.innerHTML = '';                         // Clear previous content
    const filteredItems = filteredContent;

    // Create a temporary object to hold items for each column
    const columnsData = {};
    statuses.forEach(status => {
        columnsData[status] = [];                         // Initialize empty arrays
    });

    // Group items by status
    filteredItems.forEach(item => {
        if (columnsData[item.status]) {
            columnsData[item.status].push(item);
        }
    });

    // Create columns
    statuses.forEach(status => {
        const column = document.createElement('div');
        column.className = 'list-view-column';
        column.innerHTML = `
            <h4>${status} <span class="badge">${columnsData[status].length}</span></h4>
            <div class="list-group">
                ${columnsData[status].length === 0 ? '<p class="text-center text-muted">No content</p>' : ''}
            </div>
        `;

        // Add items to column
        columnsData[status].forEach(item => {
            const itemDiv = document.createElement('div');
            itemDiv.className = `list-group-item status-${item.status.toLowerCase().replace(/\s/g, '-')}`;
            itemDiv.innerHTML = `
                <h5>${item.title}</h5>
                <div class="item-meta">
                    <p>${getIconHtml('platform', item.platform)} <strong>Platform:</strong> ${item.platform}</p>
                    <p>${getIconHtml('contentType', item.content_type)} <strong>Format:</strong> ${item.content_type}</p>
                    ${item.description ? `<p><i class="fas fa-align-left"></i> ${item.description}</p>` : ''}
                    <p><i class="fas fa-calendar-alt"></i> <strong>Date:</strong> ${item.publish_date || 'N/A'}</p>
                    <p><i class="fas fa-clock"></i> <strong>Time:</strong> ${item.publish_time || ''}</p>
                </div>
                <div class="actions mt-2">
                    <button class="btn btn-info btn-sm edit-btn" data-id="${item.id}"><i class="fas fa-edit"></i> Edit</button>
                    <button class="btn btn-outline-danger btn-sm delete-btn" data-id="${item.id}"><i class="fas fa-trash"></i> Delete</button>
                </div>
            `;
            column.querySelector('.list-group').appendChild(itemDiv);
        });

        listContentDiv.appendChild(column);
    });

    addEventListenersToButtons(listContentDiv);           // Attach event listeners
}
```

**Interview Explanation:**
- *"This creates a kanban-style view with 5 columns (one for each status)"*
- *"I first organize items into columnsData object, grouping by status"*
- *"Then I create DOM elements for each column and populate them with cards"*
- *"Each card shows title, platform, format, date, time, and action buttons"*
- **Key Logic:** The grouping logic (Lines 310-313) is important - it counts items per status

---

### 11. **renderTimelineView(filteredContent)** - Lines 363-419
**Purpose:** Renders content in chronological timeline with alternating left/right layout

**Logic:**
```javascript
function renderTimelineView(filteredContent) {
    const timelineContentDiv = document.getElementById('timelineContent');
    const noTimelineContent = document.getElementById('noTimelineContent');

    timelineContentDiv.innerHTML = '<div class="timeline-line"></div>';  // Vertical line
    
    // Filter items with publish dates and sort chronologically
    const filteredItems = filteredContent
        .filter(item => item.publish_date)
        .sort((a, b) => {
            const dateA = new Date(a.publish_date + 'T' + (a.publish_time || '00:00:00'));
            const dateB = new Date(b.publish_date + 'T' + (b.publish_time || '00:00:00'));
            return dateA - dateB;                          // Ascending order (earliest first)
        });

    noTimelineContent.style.display = filteredItems.length === 0 ? 'block' : 'none';

    // Create timeline items
    filteredItems.forEach((item, index) => {
        const itemDiv = document.createElement('div');
        itemDiv.className = `timeline-item ${index % 2 === 0 ? '' : 'timeline-item-right'}`;  // Alternate sides
        
        const publishDate = new Date(item.publish_date);
        const day = publishDate.getDate();
        const month = publishDate.toLocaleString('default', { month: 'short' });
        const year = publishDate.getFullYear();

        itemDiv.innerHTML = `
            <div class="timeline-date">
                <span class="date-day">${day}</span>
                <span class="date-month">${month}</span>
                <span class="date-year">${year}</span>
            </div>
            <div class="timeline-content">
                <div class="header-row">
                    <div class="timeline-icon">${getIconHtml('contentType', item.content_type)}</div>
                    <h5>${item.title}</h5>
                </div>
                <p><strong>Platform:</strong> ${item.platform} | <strong>Status:</strong> ${item.status}</p>
                ${item.description ? `<p>${item.description}</p>` : ''}
                <span class="timeline-meta">${item.publish_time || ''}</span>
                <div class="actions mt-2">
                    <button class="btn btn-info btn-sm edit-btn" data-id="${item.id}"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-outline-danger btn-sm delete-btn" data-id="${item.id}"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        `;
        timelineContentDiv.appendChild(itemDiv);
    });
    
    addEventListenersToButtons(timelineContentDiv);
}
```

**Interview Explanation:**
- *"This creates a vertical timeline sorted by publish date (earliest to latest)"*
- *"Notice the alternating layout: even-indexed items go left, odd-indexed go right - creates a zig-zag effect"*
- *"I use .sort() with Date comparison to order items chronologically"*
- *"Each item shows formatted date (Jan 27, 2025), title, platform, and time"*
- **Key Algorithm:** `index % 2 === 0` - divides items into left/right using modulo operator

---

### 12. **renderIdeasList()** - Lines 422-447
**Purpose:** Filters and displays only idea items (is_idea = true)

**Logic:**
```javascript
function renderIdeasList() {
    const ideas = contentItems.filter(item => item.is_idea);  // Get only ideas
    const newIdeasList = document.getElementById('newIdeasList');
    const newIdeasCount = document.getElementById('newIdeasCount');

    if (!newIdeasList || !newIdeasCount) return;

    newIdeasList.innerHTML = '';                           // Clear previous

    ideas.forEach(idea => {
        newIdeasList.appendChild(createIdeaItemElement(idea));  // Create DOM for each
    });
    
    const count = ideas.length;
    newIdeasCount.textContent = count;                    // Update counter
    if (count === 0) {
        newIdeasList.innerHTML = `<div class="idea-placeholder-text"><i class="fas fa-box-open"></i>No ideas here.</div>`;
    }
}
```

**Interview Explanation:**
- *"I filter contentItems for items where is_idea is true"*
- *"Then create a DOM element for each idea and append to the list"*
- *"If no ideas exist, show a friendly empty state message"*
- **Pattern:** Reuses createIdeaItemElement() function for clean, modular code

---

### 13. **createIdeaItemElement(idea)** - Lines 450-476
**Purpose:** Creates DOM element for a single idea

**Logic:**
```javascript
function createIdeaItemElement(idea) {
    const itemDiv = document.createElement('div');
    itemDiv.className = 'idea-item';
    itemDiv.dataset.id = idea.id;                         // Store ID in data attribute

    // Convert tags string to badge elements
    const tagsHtml = (idea.tags || '')
        .split(',')                                        // Split by comma
        .map(tag => tag.trim())                            // Remove whitespace
        .filter(tag => tag)                                // Remove empty strings
        .map(tag => `<span class="badge">${tag}</span>`)  // Create badge HTML
        .join(' ');

    itemDiv.innerHTML = `
        <h5>${idea.title}</h5>
        <p>${getIconHtml('platform', idea.platform)} ${idea.platform}</p>
        <p>${getIconHtml('contentType', idea.content_type)} ${idea.content_type}</p>
        ${idea.description ? `<p class="text-muted"><small>${idea.description}</small></p>` : ''}
        <div class="idea-tags">${tagsHtml}</div>
        <div class="actions">
            <button class="btn btn-info btn-sm edit-btn" data-id="${idea.id}"><i class="fas fa-edit"></i></button>
            <button class="btn btn-outline-danger btn-sm delete-btn" data-id="${idea.id}"><i class="fas fa-trash"></i></button>
        </div>
    `;

    addEventListenersToButtons(itemDiv);                  // Attach listeners
    return itemDiv;
}
```

**Interview Explanation:**
- *"This creates a visual card for each idea"*
- *"Notice the tags processing: I split the comma-separated string, trim whitespace, filter empty values, then map to badge HTML"*
- *"This is a great example of functional programming with .split().map().filter().map().join()"*
- **Key Skill:** Chaining array methods for elegant data transformation

---

### 14. **initializeCalendar()** - Lines 479-545
**Purpose:** Sets up FullCalendar library with configuration and event handlers

**Logic:**
```javascript
function initializeCalendar() {
    if (!calendarEl) {
        console.warn('Calendar element not found');
        return;
    }

    calendar = new FullCalendar.Calendar(calendarEl, {
        initialView: 'dayGridMonth',                      // Default: month view
        headerToolbar: {                                  // Top toolbar
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,timeGridDay'
        },
        height: 'auto',
        editable: true,                                   // Enable drag-drop
        selectable: true,
        droppable: true,
        eventDidMount: function(info) {                   // When event is rendered
            // Initialize tooltip
            if (info.el._tippy) {
                info.el._tippy.destroy();                 // Clean up old tooltip
            }
            new bootstrap.Tooltip(info.el, {
                title: `${info.event.extendedProps.platform}...`,
                html: true
            });

            // Add icons to event title
            const titleEl = info.el.querySelector('.fc-event-title-wrap');
            if (titleEl) {
                titleEl.innerHTML = `<span class="fc-event-icons">${getIconHtml('platform', info.event.extendedProps.platform)}...</span> ${info.event.extendedProps.title}`;
            }
        },
        eventClick: function(info) {                      // When event is clicked
            const item = info.event.extendedProps;
            showActionModal(item);                         // Show action modal
        },
        eventDrop: async function(info) {                 // When event is dragged
            const contentId = info.event.extendedProps.id;
            const newDate = info.event.startStr.split('T')[0];  // Extract date
            const newTime = info.event.startStr.includes('T') ? info.event.startStr.split('T')[1].substring(0, 5) : '';

            const item = contentItems.find(i => i.id === contentId);
            if(item) {
                item.publish_date = newDate;
                item.publish_time = newTime;
                try {
                    await saveContent(item);              // Save to backend
                    showToast('Content rescheduled!', 'success');
                } catch (error) {
                    info.revert();                        // Undo drag if save fails
                    showToast(`Failed: ${error.message}`, 'danger');
                }
            }
        },
        dateClick: function(info) {                       // When date is clicked
            openContentModal({ publish_date: info.dateStr });  // Open form with date pre-filled
        },
        events: []
    });
    calendar.render();
}
```

**Interview Explanation:**
- *"I initialize FullCalendar library with configuration options"*
- *"Key features I enabled:"*
  - *Editable: Users can drag events to reschedule (eventDrop handler saves to backend)*
  - *Selectable: Users can click dates to create new content*
  - *eventDidMount: Adds tooltips and icons when events render*
  - *eventClick: Shows action modal when an event is clicked*
- *"The eventDrop handler is important: when user drags an event, I extract new date/time, update locally, save to backend"*
- *"If save fails, I call info.revert() to move the event back to original position"*
- **Advanced Pattern:** Event-driven programming with callbacks

---

### 15. **openContentModal(item = {})** - Lines 548-602
**Purpose:** Opens form modal for creating or editing content/ideas

**Logic:**
```javascript
function openContentModal(item = {}) {
    contentForm.reset();                                  // Clear form
    contentIdField.value = item.id || '';                // Set ID (empty for new)
    document.getElementById('title').value = item.title || '';
    document.getElementById('description').value = item.description || '';
    document.getElementById('platform').value = item.platform || '';
    document.getElementById('contentType').value = item.content_type || '';
    
    // Set is_idea checkbox and trigger change to show/hide relevant fields
    isIdeaCheckbox.checked = item.is_idea || false;
    if (isIdeaCheckbox) { 
        isIdeaCheckbox.dispatchEvent(new Event('change'));  // Trigger logic that disables date fields
    }
    
    // Set status based on is_idea
    const statusInput = document.getElementById('status');
    const ideaStatusInput = document.getElementById('ideaStatus');

    if (item.is_idea) {
        if (ideaStatusInput) ideaStatusInput.value = item.status || 'New Idea';
    } else {
        if (statusInput) statusInput.value = item.status || 'Draft';
    }
    
    document.getElementById('tags').value = item.tags || '';
    document.getElementById('publishDate').value = item.publish_date || '';
    document.getElementById('publishTime').value = item.publish_time || '';
    
    // Handle media preview
    mediaPreview.style.display = 'none';
    mediaPreview.src = '';
    videoPreview.style.display = 'none';
    videoPreview.src = '';
    if (item.media_url) {
         if (item.media_url.match(/\.(mp4|webm|ogg)$/i)) {  // Regex check for video
            videoPreview.src = item.media_url;
            videoPreview.style.display = 'block';
        } else {
            mediaPreview.src = item.media_url;
            mediaPreview.style.display = 'block';
        }
    }
    
    deleteContentBtn.style.display = item.id ? 'inline-block' : 'none';  // Show delete only for editing
    if (modal) {
        modal.show();
    }
}
```

**Interview Explanation:**
- *"This populates the form with existing data OR empties it for new content"*
- *"Key logic points:"*
  - *If item.id exists, it's an EDIT operation; otherwise CREATE*
  - *The is_idea checkbox is set and triggers a 'change' event which shows/hides date fields*
  - *I detect media type with regex: videos end in .mp4/.webm/.ogg, images are anything else*
  - *Delete button only shows when editing (item.id exists)*
- *"The dispatchEvent() line is important: it triggers the change listener to update form visibility"*

---

### 16. **showActionModal(item)** - Lines 605-639
**Purpose:** Shows quick action menu when user clicks a calendar event

**Logic:**
```javascript
function showActionModal(item) {
    const actionModalEl = document.createElement('div');
    actionModalEl.className = 'modal fade';
    actionModalEl.innerHTML = `
        <div class="modal-dialog modal-sm">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">${item.title}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                </div>
                <div class="modal-body">
                    <p><strong>Platform:</strong> ${item.platform}</p>
                    <p><strong>Status:</strong> ${item.status}</p>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-info edit-action-btn"><i class="fas fa-edit"></i> Edit</button>
                    <button type="button" class="btn btn-outline-danger delete-action-btn"><i class="fas fa-trash"></i> Delete</button>
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(actionModalEl);
    const actionModal = new bootstrap.Modal(actionModalEl);
    
    // Attach event listeners
    actionModalEl.querySelector('.edit-action-btn').addEventListener('click', () => {
        openContentModal(item);                           // Open full edit form
        actionModal.hide();
    });
    actionModalEl.querySelector('.delete-action-btn').addEventListener('click', () => {
        handleDeleteContent(item.id);                     // Delete the item
        actionModal.hide();
    });
    
    // Cleanup when modal closes
    actionModalEl.addEventListener('hidden.bs.modal', () => {
        actionModalEl.remove();
    });
    
    actionModal.show();
}
```

**Interview Explanation:**
- *"When user clicks a calendar event, this shows a quick action menu with 2 options: Edit or Delete"*
- *"Notice I create the modal dynamically with document.createElement, not HTML"*
- *"The Edit button calls openContentModal() which loads the full edit form"*
- *"The Delete button calls handleDeleteContent() which shows a confirmation dialog"*
- **Pattern:** Dynamic modal creation for lightweight popups

---

### 17. **saveContent(itemData)** - Lines 642-685
**Purpose:** Saves content to backend via API (POST for new, PUT for updates)

**Logic:**
```javascript
async function saveContent(itemData) {
    const formData = new FormData();                       // Use FormData for file upload
    for (const key in itemData) {
        if (key === 'media_file' && (!itemData[key] || itemData[key].size === 0)) {
            continue;                                      // Skip empty files
        }
        if (itemData[key] !== undefined && itemData[key] !== null) {
            formData.append(key, itemData[key]);           // Add each field to FormData
        }
    }

    const id = formData.get('id');
    const url = id ? '/update' : '/add';                  // Determine endpoint

    try {
        const response = await fetchWithRetry(url, { method: 'POST', body: formData });  // Send to backend
        const savedItem = await response.json();          // Get response

        // Update local array
        if(id) {
             const index = contentItems.findIndex(item => String(item.id) === String(savedItem.id));
             if (index !== -1) {
                contentItems[index] = savedItem;          // Replace old item
            } else {
                contentItems.push(savedItem);
            }
        } else {
            contentItems.push(savedItem);                 // Add new item
        }
        
        showToast('Content saved successfully!', 'success');
        updateViews();                                    // Re-render all views
        updatePipelineTracker();

    } catch (error) {
        console.error('Error saving content:', error);
        showToast(`Failed to save content: ${error.message}`, 'danger');
        throw error;
    }
}
```

**Interview Explanation:**
- *"This function sends data to backend using FormData (required for file uploads)"*
- *"Key logic:"*
  - *FormData automatically handles multipart/form-data encoding*
  - *If item.id exists, send to /update endpoint; otherwise /add*
  - *After successful save, update contentItems array locally*
  - *Call updateViews() to immediately reflect changes in UI (optimistic update)*
- *"I use String comparison for IDs to avoid type mismatch bugs (backend returns integer, form field is string)"*
- **Important Pattern:** Optimistic updates - update UI immediately without waiting for full server response

---

### 18. **handleFormSubmit(e)** - Lines 688-728
**Purpose:** Handles form submission when user saves content

**Logic:**
```javascript
async function handleFormSubmit(e) {
    e.preventDefault();                                    // Prevent page refresh
    
    // Show loading state
    const saveButton = contentForm.querySelector('button[type="submit"]');
    if (saveButton) {
        saveButton.disabled = true;                       // Disable button
        saveButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';  // Show spinner
    }

    // Collect form data
    const formData = new FormData(contentForm);
    const itemData = Object.fromEntries(formData.entries());  // Convert to object

    // Fix: Ensure correct data types
    itemData.id = document.getElementById('contentId').value;
    itemData.is_idea = document.getElementById('isIdea').checked;

    // Consolidate status field
    if (itemData.is_idea) {
        itemData.publish_date = '';                       // Clear dates for ideas
        itemData.publish_time = '';
        if (itemData.ideaStatus) {
            itemData.status = itemData.ideaStatus;        // Use idea status
            delete itemData.ideaStatus;                   // Remove old field
        } else {
            itemData.status = 'New Idea';                 // Default status
        }
    } else {
        // If converting from idea to content, default to Draft
        if (['New Idea', 'Brainstorming', 'Concept', 'Rejected'].includes(itemData.status)) { 
            itemData.status = 'Draft';
        }
    }

    // Add file to itemData if selected
    const mediaFileInput = document.getElementById('mediaFile');
    if (mediaFileInput.files[0]) {
        itemData.media_file = mediaFileInput.files[0];
    }

    try {
        await saveContent(itemData);                      // Call save function
        if (modal) modal.hide();                          // Close form
    } catch (error) {
        // Error already shown in saveContent
    } finally {
        // Reset button state
        if (saveButton) {
            saveButton.disabled = false;
            saveButton.innerHTML = '<i class="fas fa-save"></i> Save Content';
        }
    }
}
```

**Interview Explanation:**
- *"This is the form submit handler that collects all form data and saves it"*
- *"Key logic:"*
  - *e.preventDefault() stops form from auto-submitting and refreshing page*
  - *Show loading spinner while saving (disabled button + spinning icon)*
  - *Convert form data to object using Object.fromEntries()*
  - *Consolidate status: if is_idea, use ideaStatus; else use status*
  - *Finally block ensures button is re-enabled even if there's an error*
- *"The loading state is important UX: tells user the request is being processed"*

---

### 19. **handleDeleteContent(id)** - Lines 731-753
**Purpose:** Deletes content after user confirmation

**Logic:**
```javascript
async function handleDeleteContent(id) {
    if (!id) {
        showToast('No content selected for deletion.', 'danger');
        return;
    }

    showConfirmation('Are you sure you want to delete this content?', async () => {
        try {
            // Send DELETE request to backend
            await fetchWithRetry(`/delete/${id}`, { method: 'DELETE' });
            showToast('Content deleted successfully!', 'success');
            
            // Remove from local array
            contentItems = contentItems.filter(item => item.id !== id);
            
            // Update UI
            if (modal) modal.hide();
            updateViews();
            updatePipelineTracker();
        } catch (error) {
            console.error('Error deleting content:', error);
            showToast(`Failed to delete content: ${error.message}`, 'danger');
        }
    });
}
```

**Interview Explanation:**
- *"This shows a confirmation dialog before deleting to prevent accidents"*
- *"Only if user confirms, it sends DELETE request to backend"*
- *"Then removes the item from contentItems array using filter()"*
- *"The filter() method returns a new array without the deleted item"*
- **Key Pattern:** Pass async callback to showConfirmation() - only executes if user confirms

---

### 20. **switchView(view)** - Lines 756-774
**Purpose:** Switches between Calendar, List, and Timeline views

**Logic:**
```javascript
function switchView(view) {
    currentView = view;                                    // Update global variable
    
    // Update badge showing current view
    if (currentViewDisplay) {
        let viewName = '';
        if (view === 'calendar') viewName = 'Calendar View';
        else if (view === 'list') viewName = 'List View';
        else if (view === 'timeline') viewName = 'Timeline View';
        if (viewName) {
            currentViewDisplay.textContent = viewName;    // Update text
            currentViewDisplay.style.display = 'inline-block';
        }
    }
    updateViews();                                         // Re-render with new view
}
```

**Interview Explanation:**
- *"This changes the global currentView variable to the selected view"*
- *"Updates the badge to show "Calendar View", "List View", or "Timeline View""*
- *"Calls updateViews() which reads currentView and renders the appropriate view"*
- **Key Insight:** Updates UI badge for user feedback

---

### 21. **addEventListenersToButtons(container)** - Lines 777-797
**Purpose:** Attaches click handlers to dynamically created Edit/Delete buttons

**Logic:**
```javascript
function addEventListenersToButtons(container) {
    // Handle edit buttons
    container.querySelectorAll('.edit-btn').forEach(button => {
        button.addEventListener('click', (e) => {
            e.stopPropagation();                           // Prevent event bubbling
            const id = parseInt(e.currentTarget.dataset.id);  // Get ID from data attribute
            const item = contentItems.find(item => item.id === id);  // Find item
            if (item) openContentModal(item);              // Open edit form
        });
    });

    // Handle delete buttons
    container.querySelectorAll('.delete-btn').forEach(button => {
        button.addEventListener('click', (e) => {
             e.stopPropagation();
            const id = parseInt(e.currentTarget.dataset.id);
            handleDeleteContent(id);
        });
    });
}
```

**Interview Explanation:**
- *"This attaches click handlers to Edit/Delete buttons that are created dynamically"*
- *"e.stopPropagation() prevents event bubbling (prevents parent click handlers from firing)"*
- *"I use data attributes (data-id) to store the content ID in HTML"*
- *"parseInt() converts string ID to number for consistent comparison"*
- **Key Pattern:** Event delegation with dynamic elements

---

### 22. **DOMContentLoaded Event** - Lines 800-927
**Purpose:** Initialization code that runs when page loads

**Logic:**
```javascript
document.addEventListener('DOMContentLoaded', async () => {
    initializeCalendar();                                 // Setup calendar
    await loadContent();                                  // Fetch content from API
    switchView('calendar');                               // Start on calendar view

    // Setup button click handlers
    if (newContentBtn) {
        newContentBtn.addEventListener('click', () => openContentModal());  // Create new content
    }
     if (newIdeaBtn) {
        newIdeaBtn.addEventListener('click', () => openContentModal({ is_idea: true }));  // Create new idea
    }

    // Setup form submit
    if (contentForm) {
        contentForm.addEventListener('submit', handleFormSubmit);
    }

    // Setup delete button in modal
    if (deleteContentBtn) {
        deleteContentBtn.addEventListener('click', () => {
            const id = parseInt(contentIdField.value);
            handleDeleteContent(id);
        });
    }

    // Setup navigation links (click to switch sections)
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            // Deactivate all nav links and activate clicked one
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            
            const sectionId = `${link.dataset.section}-section`;
            
            // Hide all sections, show the clicked one
            document.querySelectorAll('.dashboard-section').forEach(sec => sec.classList.add('d-none'));
            const sectionToShow = document.getElementById(sectionId);
            if(sectionToShow) {
                 sectionToShow.classList.remove('d-none');
            }
           
            updateViews();                                 // Re-render based on new section

            // Hide view badge for ideas/about sections
            if (link.data Section === 'ideas' || link.dataset.section === 'about') {
                if (currentViewDisplay) {
                    currentViewDisplay.style.display = 'none';
                }
            } else {
                if (currentViewDisplay) {
                    currentViewDisplay.style.display = 'inline-block';
                }
            }
        });
    });

    // Setup view switcher buttons (calendar/list/timeline)
    document.querySelectorAll('.switch-view-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            switchView(view);
             // Also activate the "View Style" nav link
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            document.querySelector('.nav-link[data-section="view-style"]').classList.add('active');
            if (currentViewDisplay) {
                currentViewDisplay.style.display = 'inline-block';
            }
        });
    });

    // Setup filter apply button
    const applyFiltersBtn = document.getElementById('applyFiltersBtn');
    if (applyFiltersBtn) {
        applyFiltersBtn.addEventListener('click', () => {
            updatePipelineTracker();
            updateViews();
        });
    }

    // Setup isIdea checkbox change handler
    if (isIdeaCheckbox) {
        isIdeaCheckbox.addEventListener('change', () => {
            const publishDateInput = document.getElementById('publishDate');
            const publishTimeInput = document.getElementById('publishTime');
            const statusSelectWrapper = document.querySelector('#status').closest('.select-wrapper');
            const ideaStatusSelectWrapper = document.querySelector('#ideaStatus').closest('.select-wrapper');
            const statusSelect = statusSelectWrapper.querySelector('select');
            const ideaStatusSelect = ideaStatusSelectWrapper.querySelector('select');
            
            const isIdea = isIdeaCheckbox.checked;
            
            // Disable date inputs for ideas
            if (publishDateInput) publishDateInput.disabled = isIdea;
            if (publishTimeInput) publishTimeInput.disabled = isIdea;
            
            // Toggle status field visibility
            if (statusSelectWrapper) {
                statusSelectWrapper.style.display = isIdea ? 'none' : 'block';
                statusSelect.disabled = isIdea;
            }
            if (ideaStatusSelectWrapper) {
                ideaStatusSelectWrapper.style.display = isIdea ? 'block' : 'none';
                ideaStatusSelect.disabled = !isIdea;
            }

            // Clear dates for ideas
            if (isIdea) {
                if (publishDateInput) publishDateInput.value = '';
                if (publishTimeInput) publishTimeInput.value = '';
            }
        });
    }

    // Setup media file preview
    const mediaFileInput = document.getElementById('mediaFile');
    if (mediaFileInput) {
        mediaFileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const fileType = file.type;
                const url = URL.createObjectURL(file);      // Create preview URL
                if (fileType.startsWith('video/')) {
                    videoPreview.src = url;
                    videoPreview.style.display = 'block';
                    mediaPreview.style.display = 'none';
                } else {
                    mediaPreview.src = url;
                    mediaPreview.style.display = 'block';
                    videoPreview.style.display = 'none';
                }
            } else {
                videoPreview.style.display = 'none';
                videoPreview.src = '';
                mediaPreview.style.display = 'none';
                mediaPreview.src = '';
            }
        });
    }
});
```

**Interview Explanation:**
- *"This runs when the page fully loads (DOM is ready)"*
- *"It's the entry point that initializes everything:"*
  - *Initialize calendar*
  - *Load content from backend*
  - *Setup all event listeners for buttons, forms, checkboxes*
- *"Notice how I check `if (element)` before adding listeners - defensive coding to prevent errors if HTML elements don't exist"*
- *"Key event listeners:"*
  - *Nav links: switch between sections*
  - *View buttons: switch between calendar/list/timeline*
  - *Form submit: save content*
  - *isIdea checkbox: toggle date fields visibility*
  - *Media file input: preview selected image/video*

---

## 🎯 Interview Q&A Preparation

### Q1: "Walk me through what happens when a user creates new content"

**Answer:**
1. User clicks "New Content" button → `openContentModal()` is called with empty object
2. Form modal opens with empty fields and delete button hidden
3. User fills form (title, platform, content_type, status, date, time, media)
4. User clicks Save → `handleFormSubmit()` is triggered
5. Form data is collected, validated, and sent to backend via `saveContent()`
6. Backend saves to SQLite database and returns saved item
7. `contentItems` array is updated locally (optimistic update)
8. `updateViews()` re-renders the current view with new content
9. Toast notification shows "Content saved successfully!"

---

### Q2: "Explain the filtering logic"

**Answer:**
- `applyFilters()` returns a filtered array using `.filter()`
- It checks 4 conditions: platform, status, dateStart, dateEnd
- Item must match ALL conditions (AND logic, not OR)
- Example: If user selects "Instagram" + "Pending" + "Jan 1 to Jan 30"
  - Only items that are: Instagram AND Pending AND published between Jan 1-30 are shown
- Ideas are excluded from main views (is_idea = true items are hidden)

---

### Q3: "How do you handle real-time updates without page refresh?"

**Answer:**
- I use optimistic updates: update UI immediately after saving
- `contentItems` array is updated before even getting server response
- `updateViews()` re-renders all active views instantly
- If save fails, error is shown but I don't revert (simplified) - production would rollback

---

### Q4: "Explain the calendar drag-drop reschedule feature"

**Answer:**
- FullCalendar's `eventDrop` handler fires when user drags an event
- I extract new date/time from the event's new position
- Update contentItems array with new date/time
- Call `saveContent()` to persist to backend
- If save fails, `info.revert()` moves event back to original position
- Show toast notification of success/failure

---

### Q5: "How do you manage form state for ideas vs regular content?"

**Answer:**
- I use the `isIdea` checkbox to toggle between two different "status" fields
- Regular content uses statuses: Draft, Pending, Scheduled, Published, Archived
- Ideas use statuses: New Idea, Brainstorming, Concept, Rejected
- When checkbox changes:
  - Date/time fields are disabled for ideas (they don't have publish dates)
  - Status dropdown is hidden and swapped with ideaStatus dropdown
  - Publish date/time are cleared

---

### Q6: "What's the benefit of storing icons in an object mapping?"

**Answer:**
- Centralized configuration: all icons in one place (Lines 18-38)
- Easy to modify: change icon for a platform in one location
- Fallback to 'Other': uses default icon if platform doesn't exist
- Reusable: `getIconHtml()` is called from multiple render functions
- Maintainability: cleaner than having icon logic scattered throughout code

---

### Q7: "How does the timeline view sorting work?"

**Answer:**
- Filter items to only those with `publish_date`
- `.sort()` with custom comparator: convert date + time to Date object
- `new Date(a.publish_date + 'T' + a.publish_time)`
- Compare: `dateA - dateB` returns negative/zero/positive for sorting
- Alternating left/right: `index % 2 === 0` puts even items on left, odd on right

---

## 🔑 Key Patterns to Highlight

1. **Async/Await** - Clean error handling vs callbacks
2. **Array Methods** - `.filter()`, `.map()`, `.find()`, `.sort()`
3. **Functional Programming** - Chaining methods for data transformation
4. **Event Delegation** - Attaching listeners to dynamic elements
5. **Closure** - Functions remembering data from outer scope (callbacks)
6. **Optimistic Updates** - Update UI before server confirms
7. **Error Recovery** - `info.revert()` for undo on failure
8. **Defensive Coding** - Check if elements exist before using them

---

