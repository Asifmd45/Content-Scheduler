let calendar;
const calendarEl = document.getElementById('calendar');
let contentItems = [];
let currentView = 'calendar'; // Default view

const modalEl = document.getElementById('contentModal');
const modal = modalEl ? new bootstrap.Modal(modalEl) : null;
const contentForm = document.getElementById('contentForm');
const contentIdField = document.getElementById('contentId');
const mediaPreview = document.getElementById('mediaPreview');
const videoPreview = document.getElementById('videoPreview');
const isIdeaCheckbox = document.getElementById('isIdea');
const deleteContentBtn = document.getElementById('deleteContentBtn');
const newContentBtn = document.getElementById('newContentBtn');
const newIdeaBtn = document.getElementById('newIdeaBtn');
const currentViewDisplay = document.getElementById('currentViewDisplay'); // New element to show selected view

// Icon mappings for platforms and content types
const platformIcons = {
    'Facebook': 'fab fa-facebook',
    'Instagram': 'fab fa-instagram',
    'Twitter': 'fab fa-twitter',
    'LinkedIn': 'fab fa-linkedin',
    'Blog': 'fas fa-blog',
    'YouTube': 'fab fa-youtube',
    'TikTok': 'fab fa-tiktok',
    'Other': 'fas fa-globe'
};

const contentTypeIcons = {
    'Post': 'fas fa-thumbtack',
    'Reel': 'fas fa-video',
    'Story': 'fas fa-fire',
    'Video': 'fas fa-film',
    'Article': 'fas fa-newspaper',
    'Image': 'fas fa-image',
    'Podcast': 'fas fa-podcast',
    'Other': 'fas fa-file-alt'
};

// Function to get icon HTML based on type and value
function getIconHtml(type, value) {
    let iconClass = '';
    if (type === 'platform') {
        iconClass = platformIcons[value] || platformIcons['Other'];
    } else if (type === 'contentType') {
        iconClass = contentTypeIcons[value] || contentTypeIcons['Other'];
    }
    return `<i class="${iconClass}"></i>`;
}

// Fetch with retry for network resilience
async function fetchWithRetry(url, options, retries = 3, delay = 1000) {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, options);
            if (!response.ok) {
                // Attempt to parse error message from server response
                const errorText = await response.text();
                let errorMessage = `HTTP error! Status: ${response.status}.`;
                try {
                    const errorJson = JSON.parse(errorText);
                    if (errorJson.error) {
                        errorMessage += ` Details: ${errorJson.error}`;
                    } else if (errorJson.message) {
                        errorMessage += ` Details: ${errorJson.message}`;
                    }
                } catch (e) {
                    // Not a JSON response, use plain text
                    errorMessage += ` Details: ${errorText}`;
                }
                throw new Error(errorMessage);
            }
            return response;
        } catch (error) {
            console.error(`Fetch attempt ${i + 1} failed for ${url}:`, error);
            if (i === retries - 1) throw error;
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
}

// Show toast notifications
function showToast(message, type) {
    const toastContainer = document.createElement('div');
    toastContainer.className = `position-fixed bottom-0 end-0 p-3`;
    toastContainer.style.zIndex = '1050';
    toastContainer.innerHTML = `
        <div class="toast align-items-center text-white bg-${type} border-0" role="alert" aria-live="assertive" aria-atomic="true">
            <div class="d-flex">
                <div class="toast-body">${message}</div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
        </div>
    `;
    document.body.appendChild(toastContainer);
    const toast = new bootstrap.Toast(toastContainer.querySelector('.toast'), { delay: 3000 });
    toast.show();
    toastContainer.addEventListener('hidden.bs.toast', () => toastContainer.remove());
}

// Show confirmation modal
function showConfirmation(message, onConfirm) {
    const confirmModalEl = document.createElement('div');
    confirmModalEl.className = 'modal fade';
    confirmModalEl.innerHTML = `
        <div class="modal-dialog modal-sm">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Confirm Action</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <div class="modal-body">
                    <p>${message}</p>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                    <button type="button" class="btn btn-danger confirm-btn">Confirm</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(confirmModalEl);
    const confirmModal = new bootstrap.Modal(confirmModalEl);
    confirmModalEl.querySelector('.confirm-btn').addEventListener('click', () => {
        onConfirm();
        confirmModal.hide();
    });
    confirmModalEl.addEventListener('hidden.bs.modal', () => confirmModalEl.remove());
    confirmModal.show();
}

// Health check polling for startup splash
let __healthIntervalId = null;
function startHealthPolling() {
    const splash = document.getElementById('splash');
    if (!splash) return;
    const maxWait = 90 * 1000; // 90 seconds
    const startTime = Date.now();

    async function check() {
        try {
            const resp = await fetch('/health', { cache: 'no-store' });
            if (resp && resp.ok) {
                // fade out and remove
                splash.style.transition = 'opacity 0.5s ease';
                splash.style.opacity = '0';
                if (__healthIntervalId) { clearInterval(__healthIntervalId); __healthIntervalId = null; }
                setTimeout(() => { if (splash && splash.parentNode) splash.parentNode.removeChild(splash); }, 600);
                return;
            }
        } catch (e) {
            // ignored — likely server sleeping
        }

        if (Date.now() - startTime > maxWait) {
            // show error and stop polling
            const spinner = splash.querySelector('.splash-spinner');
            const text = splash.querySelector('.splash-text');
            const err = splash.querySelector('.splash-error');
            if (spinner) spinner.style.display = 'none';
            if (text) text.style.display = 'none';
            if (err) err.style.display = 'block';
            if (__healthIntervalId) { clearInterval(__healthIntervalId); __healthIntervalId = null; }

            const retryBtn = document.getElementById('splashRetryBtn');
            if (retryBtn) {
                retryBtn.addEventListener('click', () => {
                    // reset UI and restart polling
                    if (spinner) spinner.style.display = 'block';
                    if (text) text.style.display = 'block';
                    if (err) err.style.display = 'none';
                    startHealthPolling();
                }, { once: true });
            }
        }
    }

    // run immediately then every 2s
    check();
    if (__healthIntervalId) clearInterval(__healthIntervalId);
    __healthIntervalId = setInterval(check, 2000);
}

// Load content from backend
// New code (lines 117-118):
async function loadContent() {
    try {
        // Check if user is logged in by checking if the content-wrapper exists
        // (content-wrapper is only rendered for logged-in users)
        const contentWrapper = document.querySelector('.content-wrapper');
        if (!contentWrapper) {
            // User is not logged in, skip loading content
            contentItems = [];
            return;
        }
        
        // Removed Authorization header, as Flask uses session cookies for authentication.
        // The browser automatically sends the session cookie with the request.
        const response = await fetchWithRetry('/api/content', { method: 'GET' });
        // ... rest of the function
        const data = await response.json();
        // Backend stores all statuses in 'status' column.
        contentItems = data; // Directly use data as backend handles 'is_idea' and 'status' appropriately
        
        updatePipelineTracker();
        updateViews(); 
    } catch (error) {
        console.error('Error loading content:', error);
        showToast(`Failed to load content: ${error.message}`, 'danger');
        contentItems = []; // Clear items on load failure to prevent displaying stale data
    }
}

// Update pipeline tracker badges
function updatePipelineTracker() {
    const statuses = ['Draft', 'Pending', 'Scheduled', 'Published', 'Archived'];
    statuses.forEach(status => {
        const count = contentItems.filter(item => item.status === status && !item.is_idea).length;
        const step = document.querySelector(`.pipeline-tracker .step[data-status="${status}"]`);
        if (step) {
            step.classList.toggle('active', count > 0);
            const badge = step.querySelector(`#${status.toLowerCase()}Count`);
            if (badge) badge.textContent = count;
        }
    });
}

// Apply filters to content items
function applyFilters() {
    const platformFilter = document.getElementById('platformFilter')?.value;
    const statusFilter = document.getElementById('statusFilter')?.value;
    const dateStart = document.getElementById('dateStart')?.value;
    const dateEnd = document.getElementById('dateEnd')?.value;

    return contentItems.filter(item => {
        // Filter out ideas for main content views, they have their own section
        if (item.is_idea) return false; 

        let matches = true;
        if (platformFilter && platformFilter !== 'All Platforms' && item.platform !== platformFilter) matches = false;
        if (statusFilter && statusFilter !== 'All Statuses' && item.status !== statusFilter) matches = false;
        if (dateStart && item.publish_date) {
            const start = new Date(dateStart);
            const publish = new Date(item.publish_date);
            if (publish < start) matches = false;
        }
        if (dateEnd && item.publish_date) {
            const end = new Date(dateEnd);
            const publish = new Date(item.publish_date);
            if (publish > end) matches = false;
        }
        return matches;
    });
}

// Update all content views based on current filters and active view
function updateViews() {
    const ideasSection = document.getElementById('ideas-section');
    const aboutSection = document.getElementById('about-section'); // Get about section
    const isIdeasSectionActive = ideasSection && !ideasSection.classList.contains('d-none');
    const isAboutSectionActive = aboutSection && !aboutSection.classList.contains('d-none'); // Check if about section is active

    // Get the pipeline tracker element (assuming it has a class 'pipeline-tracker' or a specific ID)
    const pipelineTrackerEl = document.querySelector('.pipeline-tracker'); 

    // Hide all main content views first
    document.querySelectorAll('.content-view').forEach(viewEl => viewEl.classList.add('d-none'));

    if (isIdeasSectionActive) {
        // If ideas section is active, only render ideas
        renderIdeasList();
        // Ensure ideas section itself is visible (already handled by nav-link click, but good for refresh)
        if (ideasSection) ideasSection.classList.remove('d-none');
        // Hide the current view display badge as it's not relevant for ideas
        if (currentViewDisplay) currentViewDisplay.style.display = 'none';
        // Hide pipeline tracker when ideas section is active
        if (pipelineTrackerEl) pipelineTrackerEl.classList.add('d-none');
    } else if (isAboutSectionActive) { // Handle about section
        // Ensure about section itself is visible
        if (aboutSection) aboutSection.classList.remove('d-none');
        // Hide the current view display badge as it's not relevant for about
        if (currentViewDisplay) currentViewDisplay.style.display = 'none';
        // Hide pipeline tracker when about section is active
        if (pipelineTrackerEl) pipelineTrackerEl.classList.add('d-none');
    }
    else {
        // If other sections are active, render the main content view
        const filteredContent = applyFilters();
        if (currentView === 'calendar') {
            document.getElementById('calendarView')?.classList.remove('d-none');
            // FIX: Force calendar to re-render/re-calculate size now that it's visible.
            // A small timeout ensures the DOM has finished updating its layout.
            if (calendar) {
                 setTimeout(() => calendar.updateSize(), 10);
            }
            renderCalendarEvents(filteredContent);
        } else if (currentView === 'list') {
            document.getElementById('listView')?.classList.remove('d-none');
            renderListView(filteredContent);
        } else if (currentView === 'timeline') {
            document.getElementById('timelineView')?.classList.remove('d-none');
            renderTimelineView(filteredContent);
        }
        // Ensure the current view display badge is visible
        if (currentViewDisplay) currentViewDisplay.style.display = 'inline-block';
        // Show pipeline tracker when content views are active
        if (pipelineTrackerEl) pipelineTrackerEl.classList.remove('d-none');
    }
}


// Render events on the FullCalendar
function renderCalendarEvents(filteredContent) {
    if (!calendar) {
        console.warn('Calendar not initialized, skipping event rendering.');
        return;
    }

    const events = filteredContent
        .filter(item => item.publish_date) // Ensure there's a publish date for calendar events
        .map(item => {
            let color = '#1E3A8A'; // Default dark blue for Published
            if (item.status === 'Draft') color = '#ff9500'; // Orange
            else if (item.status === 'Pending') color = '#ffcc00'; // Yellow
            else if (item.status === 'Scheduled') color = '#28a745'; // Green
            else if (item.status === 'Published') color = '#1E3A8A'; // Dark Blue
            else if (item.status === 'Archived') color = '#6c757d'; // Gray

            // Combine platform and content type icons for event title
            const iconHtml = `${getIconHtml('platform', item.platform)} ${getIconHtml('contentType', item.content_type)}`;
            const eventTitleWithIcons = `<span class="fc-event-icons">${iconHtml}</span> ${item.title}`;

            return {
                id: item.id,
                title: eventTitleWithIcons, // Use HTML for title
                start: item.publish_date + (item.publish_time ? 'T' + item.publish_time : ''),
                backgroundColor: color,
                borderColor: color,
                textColor: (item.status === 'Pending') ? '#333' : '#fff', // Better contrast for yellow
                classNames: [`status-${item.status.toLowerCase().replace(/\s/g, '-')}`],
                extendedProps: item // Store full item for easy access
            };
        });
    calendar.setOption('events', events);
}

// Render content in list/kanban view
function renderListView(filteredContent) {
    const statuses = ['Draft', 'Pending', 'Scheduled', 'Published', 'Archived'];
    const listContentDiv = document.getElementById('listContent'); // This is the main grid container
    const noListContent = document.getElementById('noListContent');
    if (!listContentDiv || !noListContent) return;

    listContentDiv.innerHTML = ''; // Clear existing list items/columns
    const filteredItems = filteredContent; // Already filtered for non-ideas in applyFilters
    noListContent.style.display = filteredItems.length === 0 ? 'block' : 'none';

    // Create a temporary object to hold items for each column
    const columnsData = {};
    statuses.forEach(status => {
        columnsData[status] = [];
    });

    filteredItems.forEach(item => {
        if (columnsData[item.status]) {
            columnsData[item.status].push(item);
        }
    });

    statuses.forEach(status => {
        const column = document.createElement('div');
        column.className = 'list-view-column'; // Use the new class
        column.innerHTML = `
            <h4>${status} <span class="badge">${columnsData[status].length}</span></h4>
            <div class="list-group">
                ${columnsData[status].length === 0 ? '<p class="text-center text-muted">No content</p>' : ''}
            </div>
        `;

        columnsData[status].forEach(item => {
            const itemDiv = document.createElement('div');
            itemDiv.className = `list-group-item status-${item.status.toLowerCase().replace(/\s/g, '-')}`;
            itemDiv.innerHTML = `
                <h5>${item.title}</h5>
                <div class="item-meta">
                    <p>${getIconHtml('platform', item.platform)} <strong>Platform:</strong> ${item.platform}</p>
                    <p>${getIconHtml('contentType', item.content_type)} <strong>Format:</strong> ${item.content_type}</p>
                    ${item.description ? `<p><i class="fas fa-align-left"></i> <strong>Description:</strong> ${item.description}</p>` : ''} <!-- New line for description -->
                    <p><i class="fas fa-calendar-alt"></i> <strong>Publish Date:</strong> ${item.publish_date || 'N/A'}</p>
                    <p><i class="fas fa-clock"></i> <strong>Publish Time:</strong> ${item.publish_time || ''}</p>
                </div>
                <div class="actions mt-2">
                    <button class="btn btn-info btn-sm edit-btn" data-id="${item.id}" title="Edit Content"><i class="fas fa-edit"></i> Edit</button>
                    <button class="btn btn-outline-danger btn-sm delete-btn" data-id="${item.id}" title="Delete Content"><i class="fas fa-trash"></i> Delete</button>
                </div>
            `;
            column.querySelector('.list-group').appendChild(itemDiv);
        });

        listContentDiv.appendChild(column);
    });

    addEventListenersToButtons(listContentDiv);
}

// Render content in timeline view
function renderTimelineView(filteredContent) {
    const timelineContentDiv = document.getElementById('timelineContent');
    const noTimelineContent = document.getElementById('noTimelineContent');
    if (!timelineContentDiv || !noTimelineContent) return;

    timelineContentDiv.innerHTML = '<div class="timeline-line"></div>'; // Clear existing list and add the line
    const filteredItems = filteredContent
        .filter(item => item.publish_date) // Only show items with a publish date
        .sort((a, b) => {
            const dateA = new Date(a.publish_date + 'T' + (a.publish_time || '00:00:00'));
            const dateB = new Date(b.publish_date + 'T' + (b.publish_time || '00:00:00'));
            return dateA - dateB;
        });

    noTimelineContent.style.display = filteredItems.length === 0 ? 'block' : 'none';

    filteredItems.forEach((item, index) => {
        const itemDiv = document.createElement('div');
        // Apply odd/even class for left/right alignment
        itemDiv.className = `timeline-item ${index % 2 === 0 ? '' : 'timeline-item-right'}`; 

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
                <div class="header-row"> <!-- NEW: Container for icon and title -->
                    <div class="timeline-icon">${getIconHtml('contentType', item.content_type)}</div>
                    <h5>${item.title}</h5>
                </div>
                <p><strong>Platform:</strong> ${item.platform} | <strong>Status:</strong> ${item.status}</p>
                ${item.description ? `<p>${item.description}</p>` : ''} <!-- New line for description -->
                <span class="timeline-meta">${item.publish_time || ''}</span>
                 <div class="actions mt-2">
                    <button class="btn btn-info btn-sm edit-btn" data-id="${item.id}" title="Edit Content"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-outline-danger btn-sm delete-btn" data-id="${item.id}" title="Delete Content"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        `;
        timelineContentDiv.appendChild(itemDiv);
    });
    
    addEventListenersToButtons(timelineContentDiv);
}

// Render the dedicated ideas list
function renderIdeasList() {
    // Filter to only include items where is_idea is true
    const ideas = contentItems.filter(item => item.is_idea);
    const newIdeasList = document.getElementById('newIdeasList');
    const newIdeasCount = document.getElementById('newIdeasCount');

    if (!newIdeasList || !newIdeasCount) return;

    newIdeasList.innerHTML = ''; // Clear existing list

    ideas.forEach(idea => {
        newIdeasList.appendChild(createIdeaItemElement(idea));
    });
    
    const count = ideas.length; 
    newIdeasCount.textContent = count;
    if (count === 0) {
        newIdeasList.innerHTML = `<div class="idea-placeholder-text"><i class="fas fa-box-open"></i>No ideas here.</div>`;
    }
}

// Create a DOM element for an idea item
function createIdeaItemElement(idea) {
    const itemDiv = document.createElement('div');
    itemDiv.className = 'idea-item';
    itemDiv.dataset.id = idea.id;

    const tagsHtml = (idea.tags || '')
        .split(',')
        .map(tag => tag.trim())
        .filter(tag => tag)
        .map(tag => `<span class="badge">${tag}</span>`)
        .join(' ');

    itemDiv.innerHTML = `
        <h5>${idea.title}</h5>
        <p>${getIconHtml('platform', idea.platform)} ${idea.platform}</p>
        <p>${getIconHtml('contentType', idea.content_type)} ${idea.content_type}</p>
        ${idea.description ? `<p class="text-muted"><small>${idea.description}</small></p>` : ''} <!-- New line for description -->
        <div class="idea-tags">${tagsHtml}</div>
        <div class="actions">
            <button class="btn btn-info btn-sm edit-btn" data-id="${idea.id}" title="Edit Idea"><i class="fas fa-edit"></i></button>
            <button class="btn btn-outline-danger btn-sm delete-btn" data-id="${idea.id}" title="Delete Idea"><i class="fas fa-trash"></i></button>
        </div>
    `;

    // Re-attach event listeners for the new element
    addEventListenersToButtons(itemDiv);
    return itemDiv;
}

// Initialize FullCalendar
function initializeCalendar() {
    if (!calendarEl) {
        console.warn('Calendar element not found, skipping calendar initialization.');
        return;
    }

    calendar = new FullCalendar.Calendar(calendarEl, {
        initialView: 'dayGridMonth',
        headerToolbar: {
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,timeGridDay'
        },
        height: 'auto', 
        contentHeight: 'auto',
        editable: true, // Enable dragging and resizing
        selectable: true,
        droppable: true,
        eventDidMount: function(info) {
            // Destroy existing tippy instance to prevent duplicates if event is re-rendered
            if (info.el._tippy) {
                info.el._tippy.destroy();
            }
            new bootstrap.Tooltip(info.el, {
                title: `${info.event.extendedProps.platform ? getIconHtml('platform', info.event.extendedProps.platform) + ' ' : ''}
                        ${info.event.extendedProps.content_type ? getIconHtml('contentType', info.event.extendedProps.content_type) + ' ' : ''}
                        ${info.event.extendedProps.title}<br>
                        Platform: ${info.event.extendedProps.platform}<br>
                        Status: ${info.event.extendedProps.status}`,
                placement: 'top',
                trigger: 'hover',
                html: true,
                container: 'body',
                customClass: 'fc-event-tooltip'
            });

            // Add the icons directly to the event title element after it's rendered
            // This targets the .fc-event-title-wrap or .fc-event-title element
            const titleEl = info.el.querySelector('.fc-event-title-wrap') || info.el.querySelector('.fc-event-title');
            if (titleEl) {
                titleEl.innerHTML = `<span class="fc-event-icons">${getIconHtml('platform', info.event.extendedProps.platform)} ${getIconHtml('contentType', info.event.extendedProps.content_type)}</span> ${info.event.extendedProps.title}`;
            }
        },
        eventClick: function(info) {
            const item = info.event.extendedProps;
            showActionModal(item);
        },
        // Handle event dropping (rescheduling)
        eventDrop: async function(info) {
            const contentId = info.event.extendedProps.id;
            // FullCalendar provides the new start date/time in ISO string format
            const newDate = info.event.startStr.split('T')[0];
            // Extract time if it exists, otherwise default to empty string
            const newTime = info.event.startStr.includes('T') ? info.event.startStr.split('T')[1].substring(0, 5) : '';

            // Find the original item in the local contentItems array
            const item = contentItems.find(i => i.id === contentId);
            if(item) {
                // Update the item's publish date and time
                item.publish_date = newDate;
                item.publish_time = newTime;
                try {
                    // Save the updated item to the backend
                    await saveContent(item);
                    showToast('Content rescheduled successfully!', 'success');
                } catch (error) {
                    // If saving fails, revert the event's position on the calendar
                    info.revert(); 
                    showToast(`Failed to update schedule: ${error.message}`, 'danger');
                }
            }
        },
        dateClick: function(info) {
            openContentModal({ publish_date: info.dateStr });
        },
        events: []
    });
    calendar.render();
}

// Show action modal for content items
function showActionModal(item) {
    const actionModalEl = document.createElement('div');
    actionModalEl.className = 'modal fade';
    actionModalEl.innerHTML = `
        <div class="modal-dialog modal-sm">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">${item.title}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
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
    actionModalEl.querySelector('.edit-action-btn').addEventListener('click', () => {
        openContentModal(item);
        actionModal.hide();
    });
    actionModalEl.querySelector('.delete-action-btn').addEventListener('click', () => {
        handleDeleteContent(item.id);
        actionModal.hide();
    });
    actionModalEl.addEventListener('hidden.bs.modal', () => {
        actionModalEl.remove();
    });
    actionModal.show();
}

// Open content creation/edit modal
// script.js
function openContentModal(item = {}) {
    contentForm.reset();
    contentIdField.value = item.id || '';
    document.getElementById('title').value = item.title || '';
    document.getElementById('description').value = item.description || ''; // Add this line
    document.getElementById('platform').value = item.platform || '';
    document.getElementById('contentType').value = item.content_type || '';
    
    // Set isIdea checkbox and trigger change event to disable/enable fields
    isIdeaCheckbox.checked = item.is_idea || false;
    // Dispatch event only if the checkbox exists to prevent errors
    if (isIdeaCheckbox) { 
        isIdeaCheckbox.dispatchEvent(new Event('change')); // Trigger change to update disabled states
    }
    
    // Set status based on whether it's an idea or not, respecting the backend's single 'status' field
    // For ideas, the status in the DB might be "New Idea", "Brainstorming", etc.
    // For non-ideas, it's Draft, Pending, etc.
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
    
    // Media preview logic
    mediaPreview.style.display = 'none';
    mediaPreview.src = '';
    videoPreview.style.display = 'none';
    videoPreview.src = '';
    if (item.media_url) {
         if (item.media_url.match(/\.(mp4|webm|ogg)$/i)) {
            videoPreview.src = item.media_url;
            videoPreview.style.display = 'block';
        } else {
            mediaPreview.src = item.media_url;
            mediaPreview.style.display = 'block';
        }
    }
    
    deleteContentBtn.style.display = item.id ? 'inline-block' : 'none';
    if (modal) { // Ensure modal exists before showing
        modal.show();
    } else {
        console.error('Content modal element not found, cannot open modal.');
        showToast('Error: Content modal is not available.', 'danger');
    }
}

// Save content (add or update) to backend
async function saveContent(itemData) {
    const formData = new FormData();
    for (const key in itemData) {
        // Exclude media_file if it's empty, and handle boolean for is_idea
        if (key === 'media_file' && (!itemData[key] || itemData[key].size === 0)) {
            continue; // Skip empty file input
        }
        if (itemData[key] !== undefined && itemData[key] !== null) {
            formData.append(key, itemData[key]);
        }
    }

    const id = formData.get('id');
    const url = id ? '/update' : '/add';

    try {
        const response = await fetchWithRetry(url, { method: 'POST', body: formData });
        const savedItem = await response.json(); // Server should return the updated/new item

        // Update the local contentItems array
        if(id) {
             const index = contentItems.findIndex(item => String(item.id) === String(savedItem.id));
             if (index !== -1) {
                contentItems[index] = savedItem;
            } else {
                // If it was a new item that somehow had an id, push it.
                contentItems.push(savedItem);
            }
        } else {
            contentItems.push(savedItem);
        }
        
        showToast('Content saved successfully!', 'success');
        updateViews(); // Re-render all views
        updatePipelineTracker();

    } catch (error) {
        console.error('Error saving content:', error);
        showToast(`Failed to save content: ${error.message}`, 'danger');
        throw error; // Re-throw to be caught by the form handler
    }
}


// Handle form submission for content (add/edit)
async function handleFormSubmit(e) {
    e.preventDefault();
    const saveButton = contentForm.querySelector('button[type="submit"]');
    if (saveButton) { // Ensure button exists
        saveButton.disabled = true;
        saveButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
    }

    const formData = new FormData(contentForm);
    const itemData = Object.fromEntries(formData.entries());

    // FIX: Get correct boolean value for is_idea and ensure ID is present
    itemData.id = document.getElementById('contentId').value;
    itemData.is_idea = document.getElementById('isIdea').checked;

    // FIX: Consolidate status from the correct dropdown and clear irrelevant fields
    if (itemData.is_idea) {
        itemData.publish_date = '';
        itemData.publish_time = '';
        // The form data will contain 'ideaStatus' because the other is disabled.
        // We must rename it to 'status' for the backend.
        if (itemData.ideaStatus) {
            itemData.status = itemData.ideaStatus;
            delete itemData.ideaStatus; // Clean up the object
        } else {
            itemData.status = 'New Idea'; // Fallback for new ideas
        }
    } else {
        // If not an idea, the 'status' field is already correct from the form.
        // We just need to handle the case where we are converting an idea to content.
        if (['New Idea', 'Brainstorming', 'Concept', 'Rejected'].includes(itemData.status)) { 
            itemData.status = 'Draft'; // Default to Draft for non-ideas if it was an idea status
        }
    }

    // Add media file to itemData if it exists
    const mediaFileInput = document.getElementById('mediaFile');
    if (mediaFileInput.files[0]) {
        itemData.media_file = mediaFileInput.files[0];
    }

    try {
        await saveContent(itemData);
        if (modal) modal.hide();
    } catch (error) {
        // Error toast is already shown in saveContent
    } finally {
        if (saveButton) {
            saveButton.disabled = false;
            saveButton.innerHTML = '<i class="fas fa-save"></i> Save Content';
        }
    }
}


// Handle content deletion
async function handleDeleteContent(id) {
    if (!id) {
        showToast('No content selected for deletion.', 'danger');
        return;
    }

    showConfirmation('Are you sure you want to delete this content?', async () => {
        try {
            await fetchWithRetry(`/delete/${id}`, { method: 'DELETE' });
            showToast('Content deleted successfully!', 'success');
            // Remove from local array
            contentItems = contentItems.filter(item => item.id !== id);
            if (modal) modal.hide();
            updateViews();
            updatePipelineTracker();
        } catch (error) {
            console.error('Error deleting content:', error);
            showToast(`Failed to delete content: ${error.message}`, 'danger');
        }
    });
}

// Switch between calendar, list, and timeline views
function switchView(view) {
    currentView = view;
    // Update the display text for the current view in the "View Style" section
    if (currentViewDisplay) {
        let viewName = '';
        if (view === 'calendar') viewName = 'Calendar View';
        else if (view === 'list') viewName = 'List View';
        else if (view === 'timeline') viewName = 'Timeline View';
        if (viewName) {
            currentViewDisplay.textContent = viewName;
            currentViewDisplay.style.display = 'inline-block'; // Ensure it's visible
        }
    }
    updateViews(); // Re-render all views
}

// Add event listeners to dynamically created buttons (edit/delete)
function addEventListenersToButtons(container) {
    container.querySelectorAll('.edit-btn').forEach(button => {
        button.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = parseInt(e.currentTarget.dataset.id);
            const item = contentItems.find(item => item.id === id);
            if (item) openContentModal(item);
        });
    });

    container.querySelectorAll('.delete-btn').forEach(button => {
        button.addEventListener('click', (e) => {
             e.stopPropagation();
            const id = parseInt(e.currentTarget.dataset.id);
            handleDeleteContent(id);
        });
    });
}

// Initialize on DOMContentLoaded
document.addEventListener('DOMContentLoaded', async () => {
    // Start polling /health to remove startup splash once backend is awake (only on index)
    if (document.getElementById('splash')) {
        try { startHealthPolling(); } catch (e) { /* ignore */ }
    }
    initializeCalendar();
    await loadContent(); // This now also calls updateViews
    switchView('calendar'); // Start on the calendar view

    if (newContentBtn) {
        newContentBtn.addEventListener('click', () => openContentModal());
    }
     if (newIdeaBtn) {
        newIdeaBtn.addEventListener('click', () => openContentModal({ is_idea: true }));
    }

    if (contentForm) {
        contentForm.addEventListener('submit', handleFormSubmit);
    }

    if (deleteContentBtn) {
        deleteContentBtn.addEventListener('click', () => {
            const id = parseInt(contentIdField.value);
            handleDeleteContent(id);
        });
    }

    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            // Deactivate all nav links and activate the clicked one
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            
            const sectionId = `${link.dataset.section}-section`;
            
            // Hide all dashboard sections initially
            document.querySelectorAll('.dashboard-section').forEach(sec => sec.classList.add('d-none'));
            
            // Show the clicked dashboard section
            const sectionToShow = document.getElementById(sectionId);
            if(sectionToShow) {
                 sectionToShow.classList.remove('d-none');
            }
           
            // Update views based on the selected section (this will handle d-none for content-views)
            updateViews();

            // Special handling for currentViewDisplay badge visibility based on section
            if (link.dataset.section === 'ideas' || link.dataset.section === 'about') { // Added 'about' here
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

    document.querySelectorAll('.switch-view-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            switchView(view);
             // Also activate the "View Style" nav link since switching views is part of it
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            document.querySelector('.nav-link[data-section="view-style"]').classList.add('active');
            // Ensure current view display is visible when switching content views
            if (currentViewDisplay) {
                currentViewDisplay.style.display = 'inline-block';
            }
        });
    });

    const applyFiltersBtn = document.getElementById('applyFiltersBtn');
    if (applyFiltersBtn) {
        applyFiltersBtn.addEventListener('click', () => {
            updatePipelineTracker();
            updateViews();
        });
    }

    // Event listener for isIdea checkbox to toggle publish date/time and status input
    if (isIdeaCheckbox) {
        isIdeaCheckbox.addEventListener('change', () => {
            const publishDateInput = document.getElementById('publishDate');
            const publishTimeInput = document.getElementById('publishTime');
            const statusSelectWrapper = document.querySelector('#status').closest('.select-wrapper');
            const ideaStatusSelectWrapper = document.querySelector('#ideaStatus').closest('.select-wrapper');
            const statusSelect = statusSelectWrapper.querySelector('select');
            const ideaStatusSelect = ideaStatusSelectWrapper.querySelector('select');
            
            const isIdea = isIdeaCheckbox.checked;
            
            // Disable/enable publish date/time based on 'isIdea'
            if (publishDateInput) publishDateInput.disabled = isIdea;
            if (publishTimeInput) publishTimeInput.disabled = isIdea;
            
            // FIX: Toggle visibility and DISABLED state. Disabled inputs are not submitted with forms.
            if (statusSelectWrapper) {
                statusSelectWrapper.style.display = isIdea ? 'none' : 'block';
                statusSelect.disabled = isIdea;
            }
            if (ideaStatusSelectWrapper) {
                ideaStatusSelectWrapper.style.display = isIdea ? 'block' : 'none';
                ideaStatusSelect.disabled = !isIdea;
            }

            if (isIdea) {
                if (publishDateInput) publishDateInput.value = '';
                if (publishTimeInput) publishTimeInput.value = '';
            }
        });
    }

    const mediaFileInput = document.getElementById('mediaFile');
    if (mediaFileInput) {
        mediaFileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const fileType = file.type;
                const url = URL.createObjectURL(file);
                if (fileType.startsWith('video/')) {
                    videoPreview.src = url;
                    videoPreview.style.display = 'block';
                    mediaPreview.style.display = 'none';
                } else {
                    mediaPreview.src = url;
                    mediaPreview.style.display = 'block';
                    videoPreview.style.display = 'none';
                }
            } else { // Handle case where file is deselected
                videoPreview.style.display = 'none';
                videoPreview.src = '';
                mediaPreview.style.display = 'none';
                mediaPreview.src = '';
            }
        });
    }
});
