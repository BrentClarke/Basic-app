class EisenhowerMatrix {
    constructor() {
        this.tasks = {
            urgent_important: [],
            not_urgent_important: [],
            urgent_not_important: [],
            not_urgent_not_important: []
        };

        this.init();
    }

    init() {
        this.loadTasks();
        this.loadDarkMode();
        this.renderMatrix();
        this.createControlButtons();
        this.bindEvents();
    }

    createControlButtons() {
        const app = document.getElementById('app');

        // Check if buttons already exist
        if (app.querySelector('.control-buttons')) {
            // Update dark mode button text if it exists
            const darkModeBtn = app.querySelector('.dark-mode-btn');
            if (darkModeBtn) {
                const isDark = document.body.classList.contains('dark-mode');
                darkModeBtn.textContent = isDark ? '☀️ Light Mode' : '🌙 Dark Mode';
            }
            return;
        }

        // Create buttons container
        const buttonsContainer = document.createElement('div');
        buttonsContainer.className = 'control-buttons';

        // Download button
        const downloadBtn = document.createElement('button');
        downloadBtn.textContent = '⬇️ Download Tasks';
        downloadBtn.className = 'control-btn download-btn';
        downloadBtn.onclick = () => this.downloadTasks();

        // Upload button and hidden file input
        const uploadBtn = document.createElement('button');
        uploadBtn.textContent = '⬆️ Upload Tasks';
        uploadBtn.className = 'control-btn upload-btn';

        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.json';
        fileInput.style.display = 'none';
        fileInput.onchange = (e) => this.uploadTasks(e);

        uploadBtn.onclick = () => fileInput.click();

        // Dark mode toggle button
        const darkModeBtn = document.createElement('button');
        darkModeBtn.textContent = '🌙 Dark Mode';
        darkModeBtn.className = 'control-btn dark-mode-btn';
        darkModeBtn.onclick = () => this.toggleDarkMode();

        buttonsContainer.appendChild(downloadBtn);
        buttonsContainer.appendChild(uploadBtn);
        buttonsContainer.appendChild(darkModeBtn);
        buttonsContainer.appendChild(fileInput);

        // Insert buttons after the title
        const title = app.querySelector('h1');
        title.insertAdjacentElement('afterend', buttonsContainer);
    }

    renderMatrix() {
        const container = document.getElementById('matrix-container');
        container.innerHTML = '';

        const quadrants = [
            {
                key: 'urgent_important',
                title: 'Urgent & Important',
                subtitle: 'DO FIRST',
                className: 'urgent-important'
            },
            {
                key: 'not_urgent_important',
                title: 'Not Urgent & Important',
                subtitle: 'SCHEDULE',
                className: 'not-urgent-important'
            },
            {
                key: 'urgent_not_important',
                title: 'Urgent & Not Important',
                subtitle: 'DELEGATE',
                className: 'urgent-not-important'
            },
            {
                key: 'not_urgent_not_important',
                title: 'Not Urgent & Not Important',
                subtitle: 'ELIMINATE',
                className: 'not-urgent-not-important'
            }
        ];

        quadrants.forEach(quadrant => {
            const quadrantEl = this.createQuadrant(quadrant);
            container.appendChild(quadrantEl);
        });
    }

    createQuadrant(quadrant) {
        const quadrantEl = document.createElement('div');
        quadrantEl.className = `quadrant ${quadrant.className}`;

        const title = document.createElement('div');
        title.className = 'quadrant-title';
        title.innerHTML = `${quadrant.title}<br><small>${quadrant.subtitle}</small>`;
        title.title = 'Click to add a new task';

        const taskList = document.createElement('ul');
        taskList.className = 'task-list';
        taskList.title = 'Click here to add a new task';

        this.tasks[quadrant.key].forEach((task, index) => {
            const taskItem = this.createTaskItem(task, quadrant.key, index);
            taskList.appendChild(taskItem);
        });

        // Make task list scrollable if more than 3 tasks
        this.updateTaskListScrollability(taskList, this.tasks[quadrant.key].length);

        // Make the entire quadrant clickable to add tasks
        quadrantEl.onclick = (e) => {
            // Only trigger if clicking on empty areas (not on tasks or interactive elements)
            if (e.target === quadrantEl ||
                e.target === title ||
                e.target.tagName === 'SMALL' ||
                e.target === taskList ||
                e.target.classList.contains('quadrant-title')) {
                this.addTask(quadrant.key);
            }
        };
        quadrantEl.style.cursor = 'pointer';

        // Make the entire quadrant a drop zone
        quadrantEl.ondragover = (e) => {
            e.preventDefault();
            // Add visual feedback for the entire quadrant
            quadrantEl.style.backgroundColor = 'rgba(52, 152, 219, 0.1)';
        };

        quadrantEl.ondragleave = (e) => {
            // Only reset if we're leaving the quadrant entirely
            if (!quadrantEl.contains(e.relatedTarget)) {
                quadrantEl.style.backgroundColor = '';
            }
        };

        quadrantEl.ondrop = (e) => {
            e.preventDefault();
            e.stopPropagation();
            quadrantEl.style.backgroundColor = '';

            try {
                const draggedData = JSON.parse(e.dataTransfer.getData('text/plain'));

                // If dropping on a different quadrant, move to the top of that quadrant
                if (draggedData.quadrant !== quadrant.key) {
                    this.moveTaskToQuadrant(draggedData.quadrant, draggedData.index, quadrant.key, 0);
                }
            } catch (error) {
                console.error('Error handling drop on quadrant:', error);
            }
        };

        // Make task list a drop zone for precise positioning
        taskList.ondragover = (e) => {
            e.preventDefault();
            e.stopPropagation(); // Prevent quadrant handler from firing
            // Add visual feedback for the task list
            taskList.style.backgroundColor = 'rgba(52, 152, 219, 0.2)';
        };

        taskList.ondragleave = (e) => {
            // Only reset if we're leaving the task list entirely
            if (!taskList.contains(e.relatedTarget)) {
                taskList.style.backgroundColor = '';
            }
        };

        taskList.ondrop = (e) => {
            e.preventDefault();
            e.stopPropagation();
            taskList.style.backgroundColor = '';

            try {
                const draggedData = JSON.parse(e.dataTransfer.getData('text/plain'));

                // If dropping on a different quadrant, move to the end of that quadrant
                if (draggedData.quadrant !== quadrant.key) {
                    this.moveTaskToQuadrant(draggedData.quadrant, draggedData.index, quadrant.key);
                }
            } catch (error) {
                console.error('Error handling drop on task list:', error);
            }
        };

        quadrantEl.appendChild(title);
        quadrantEl.appendChild(taskList);

        return quadrantEl;
    }

    createTaskItem(task, quadrantKey, index) {
        const taskItem = document.createElement('li');
        taskItem.className = 'task-item';

        // Handle both old string format and new object format
        const taskText = typeof task === 'string' ? task : task.text;
        const taskObj = typeof task === 'string' ? { text: task, createdOn: null, lastEdited: null, dueDate: null, notes: '' } : task;

        const dueDateDisplay = taskObj.dueDate ?
            `<div class="task-due-date">Due: ${new Date(taskObj.dueDate).toLocaleString()}</div>` :
            '';

        const notesIndicator = (taskObj.notes && taskObj.notes.trim()) ?
            `<div class="task-notes-indicator">📝</div>` :
            '';

        taskItem.innerHTML = `
            <div class="task-content">
                <div class="task-text">${taskText}</div>
                ${dueDateDisplay}
            </div>
            ${notesIndicator}
        `;

        // Add urgency class based on due date
        if (taskObj.dueDate) {
            const urgencyClass = this.getUrgencyClass(taskObj.dueDate);
            if (urgencyClass) {
                taskItem.classList.add(urgencyClass);
            }
        }

        taskItem.draggable = true;
        taskItem.dataset.quadrant = quadrantKey;
        taskItem.dataset.index = index;

        taskItem.onclick = (e) => {
            e.stopPropagation(); // Prevent quadrant click from firing
            this.openTaskModal(quadrantKey, index);
        };
        taskItem.title = 'Click to edit or drag to reorder/move between quadrants';

        // Drag and drop handlers
        taskItem.ondragstart = (e) => {
            e.dataTransfer.setData('text/plain', JSON.stringify({
                quadrant: quadrantKey,
                index: index,
                task: task
            }));
            taskItem.style.opacity = '0.5';
        };

        taskItem.ondragend = (e) => {
            taskItem.style.opacity = '1';
        };

        taskItem.ondragover = (e) => {
            e.preventDefault();
            taskItem.style.borderTop = '2px solid #3498db';
        };

        taskItem.ondragleave = (e) => {
            taskItem.style.borderTop = '';
        };

        taskItem.ondrop = (e) => {
            e.preventDefault();
            e.stopPropagation();
            taskItem.style.borderTop = '';

            try {
                const draggedData = JSON.parse(e.dataTransfer.getData('text/plain'));
                const targetQuadrant = quadrantKey;
                const targetIndex = parseInt(index);

                if (draggedData.quadrant === targetQuadrant && draggedData.index !== targetIndex) {
                    // Reorder within the same quadrant
                    this.reorderTask(draggedData.quadrant, draggedData.index, targetIndex);
                } else if (draggedData.quadrant !== targetQuadrant) {
                    // Move to different quadrant and insert at target position
                    this.moveTaskToQuadrant(draggedData.quadrant, draggedData.index, targetQuadrant, targetIndex);
                }
            } catch (error) {
                console.error('Error handling drop:', error);
            }
        };

        return taskItem;
    }

    addTask(quadrantKey) {
        const taskText = prompt('Enter new task:');
        if (taskText && taskText.trim()) {
            const now = new Date().toISOString();
            const taskObject = {
                text: taskText.trim(),
                createdOn: now,
                lastEdited: now,
                dueDate: null,
                notes: ''
            };
            this.tasks[quadrantKey].push(taskObject);
            this.saveTasks();
            this.renderMatrix();
        }
    }

    openTaskModal(quadrantKey, index) {
        const currentTask = this.tasks[quadrantKey][index];

        // Handle both old string format and new object format
        const taskObj = typeof currentTask === 'string'
            ? { text: currentTask, createdOn: null, lastEdited: null, dueDate: null, notes: '' }
            : currentTask;

        // Create modal overlay
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';

        // Create modal content
        const modal = document.createElement('div');
        modal.className = 'modal';

        const modalHeader = document.createElement('div');
        modalHeader.className = 'modal-header';
        modalHeader.innerHTML = '<h3>Edit Task</h3>';

        const modalBody = document.createElement('div');
        modalBody.className = 'modal-body';

        // Task description textarea
        const textareaLabel = document.createElement('label');
        textareaLabel.className = 'modal-label';
        textareaLabel.textContent = 'Task Description:';

        const textarea = document.createElement('textarea');
        textarea.className = 'task-textarea';
        textarea.value = taskObj.text;
        textarea.placeholder = 'Enter task description...';
        textarea.rows = 3;

        // Due date picker
        const dueDateLabel = document.createElement('label');
        dueDateLabel.className = 'modal-label';
        dueDateLabel.textContent = 'Due Date:';

        const dateTimeContainer = document.createElement('div');
        dateTimeContainer.className = 'datetime-container';

        const dueDateInput = document.createElement('input');
        dueDateInput.type = 'date';
        dueDateInput.className = 'date-input';

        const dueTimeInput = document.createElement('input');
        dueTimeInput.type = 'time';
        dueTimeInput.className = 'time-input';

        if (taskObj.dueDate) {
            if (taskObj.dueDate.includes('T')) {
                // Full datetime format
                const [datePart, timePart] = taskObj.dueDate.split('T');
                dueDateInput.value = datePart;
                dueTimeInput.value = timePart.split('.')[0]; // Remove milliseconds if present
            } else {
                // Date-only format
                dueDateInput.value = taskObj.dueDate;
                dueTimeInput.value = '09:00'; // Default to 9 AM
            }
        } else {
            dueTimeInput.value = '09:00'; // Default to 9 AM for new dates
        }

        dateTimeContainer.appendChild(dueDateInput);
        dateTimeContainer.appendChild(dueTimeInput);

        // Notes field
        const notesLabel = document.createElement('label');
        notesLabel.className = 'modal-label';
        notesLabel.textContent = 'Notes:';

        const notesTextarea = document.createElement('textarea');
        notesTextarea.className = 'notes-textarea';
        notesTextarea.value = taskObj.notes || '';
        notesTextarea.placeholder = 'Add notes, links, or additional information...';
        notesTextarea.rows = 3;

        // Date info display
        const dateInfo = document.createElement('div');
        dateInfo.className = 'date-info';

        let dateInfoHTML = '';
        if (taskObj.createdOn) {
            dateInfoHTML += `<div class="date-info-item">Created: ${new Date(taskObj.createdOn).toLocaleString()}</div>`;
        }
        if (taskObj.lastEdited && taskObj.lastEdited !== taskObj.createdOn) {
            dateInfoHTML += `<div class="date-info-item">Last edited: ${new Date(taskObj.lastEdited).toLocaleString()}</div>`;
        }
        dateInfo.innerHTML = dateInfoHTML;

        modalBody.appendChild(textareaLabel);
        modalBody.appendChild(textarea);
        modalBody.appendChild(dueDateLabel);
        modalBody.appendChild(dateTimeContainer);
        modalBody.appendChild(notesLabel);
        modalBody.appendChild(notesTextarea);
        if (dateInfoHTML) {
            modalBody.appendChild(dateInfo);
        }

        const modalFooter = document.createElement('div');
        modalFooter.className = 'modal-footer';

        const saveBtn = document.createElement('button');
        saveBtn.className = 'modal-btn save-btn';
        saveBtn.textContent = 'Save';
        saveBtn.onclick = () => {
            const newText = textarea.value.trim();
            if (newText) {
                let dueDateTime = null;
                if (dueDateInput.value) {
                    const dateStr = dueDateInput.value;
                    const timeStr = dueTimeInput.value || '09:00';
                    dueDateTime = `${dateStr}T${timeStr}:00`;
                }

                const updatedTask = {
                    text: newText,
                    createdOn: taskObj.createdOn || new Date().toISOString(),
                    lastEdited: new Date().toISOString(),
                    dueDate: dueDateTime,
                    notes: notesTextarea.value || ''
                };
                this.tasks[quadrantKey][index] = updatedTask;
                this.saveTasks();
                this.renderMatrix();
            }
            this.closeModal(overlay);
        };

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'modal-btn delete-btn';
        deleteBtn.textContent = 'Delete';
        deleteBtn.onclick = () => {
            if (confirm('Are you sure you want to delete this task?')) {
                this.tasks[quadrantKey].splice(index, 1);
                this.saveTasks();
                this.renderMatrix();
            }
            this.closeModal(overlay);
        };

        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'modal-btn cancel-btn';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.onclick = () => this.closeModal(overlay);

        modalFooter.appendChild(saveBtn);
        modalFooter.appendChild(deleteBtn);
        modalFooter.appendChild(cancelBtn);

        modal.appendChild(modalHeader);
        modal.appendChild(modalBody);
        modal.appendChild(modalFooter);

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        // Focus on textarea and select all text
        setTimeout(() => {
            textarea.focus();
            textarea.select();
        }, 10);

        // Close modal when clicking overlay
        overlay.onclick = (e) => {
            if (e.target === overlay) {
                this.closeModal(overlay);
            }
        };

        // Close modal with Escape key
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                this.closeModal(overlay);
                document.removeEventListener('keydown', handleEscape);
            }
        };
        document.addEventListener('keydown', handleEscape);
    }

    getUrgencyClass(dueDate) {
        if (!dueDate) return null;

        const now = new Date();
        const due = new Date(dueDate);
        const timeDiff = due.getTime() - now.getTime();

        // Convert to hours
        const hoursUntilDue = timeDiff / (1000 * 60 * 60);

        // Debug logging
        console.log(`Task due: ${dueDate}, Hours until due: ${hoursUntilDue.toFixed(1)}`);

        if (hoursUntilDue <= 0) {
            console.log('Applying due-urgent class (overdue)');
            return 'due-urgent'; // Red - overdue (past due date)
        } else if (hoursUntilDue <= 2) {
            console.log('Applying due-urgent class (within 2 hours)');
            return 'due-urgent'; // Red - within 2 hours
        } else if (hoursUntilDue <= 24) {
            console.log('Applying due-warning class');
            return 'due-warning'; // Yellow - within 1 day
        } else if (hoursUntilDue <= 72) {
            console.log('Applying due-upcoming class');
            return 'due-upcoming'; // Green - within 3 days
        }

        console.log('No urgency class applied');
        return null;
    }

    updateTaskListScrollability(taskList, taskCount) {
        if (taskCount > 3) {
            taskList.classList.add('scrollable');
        } else {
            taskList.classList.remove('scrollable');
        }
    }

    closeModal(overlay) {
        document.body.removeChild(overlay);
    }

    bindEvents() {
        // Add keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey) {
                switch(e.key) {
                    case '1':
                        e.preventDefault();
                        this.addTask('urgent_important');
                        break;
                    case '2':
                        e.preventDefault();
                        this.addTask('not_urgent_important');
                        break;
                    case '3':
                        e.preventDefault();
                        this.addTask('urgent_not_important');
                        break;
                    case '4':
                        e.preventDefault();
                        this.addTask('not_urgent_not_important');
                        break;
                }
            }
        });
    }

    loadTasks() {
        const savedTasks = localStorage.getItem('eisenhower-tasks');
        if (savedTasks) {
            try {
                this.tasks = JSON.parse(savedTasks);
            } catch (e) {
                console.error('Error loading tasks from localStorage:', e);
                this.tasks = {
                    urgent_important: [],
                    not_urgent_important: [],
                    urgent_not_important: [],
                    not_urgent_not_important: []
                };
            }
        }
    }

    reorderTask(quadrantKey, fromIndex, toIndex) {
        const tasks = this.tasks[quadrantKey];
        const task = tasks.splice(fromIndex, 1)[0];
        tasks.splice(toIndex, 0, task);
        this.saveTasks();
        this.renderMatrix();
    }

    moveTaskToQuadrant(fromQuadrant, fromIndex, toQuadrant, toIndex = null) {
        const task = this.tasks[fromQuadrant].splice(fromIndex, 1)[0];

        if (toIndex !== null) {
            // Insert at specific position
            this.tasks[toQuadrant].splice(toIndex, 0, task);
        } else {
            // Add to end of list
            this.tasks[toQuadrant].push(task);
        }

        this.saveTasks();
        this.renderMatrix();
    }

    downloadTasks() {
        const data = {
            tasks: this.tasks,
            exportDate: new Date().toISOString(),
            version: '1.0'
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `eisenhower-matrix-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    uploadTasks(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);

                // Validate the file format
                if (data.tasks && typeof data.tasks === 'object') {
                    // Ensure all required quadrants exist
                    const requiredQuadrants = ['urgent_important', 'not_urgent_important', 'urgent_not_important', 'not_urgent_not_important'];
                    const validTasks = {};

                    requiredQuadrants.forEach(quadrant => {
                        validTasks[quadrant] = Array.isArray(data.tasks[quadrant]) ? data.tasks[quadrant] : [];
                    });

                    this.tasks = validTasks;
                    this.saveTasks();
                    this.renderMatrix();

                    alert('Tasks loaded successfully!');
                } else {
                    alert('Invalid file format. Please upload a valid Eisenhower Matrix file.');
                }
            } catch (error) {
                console.error('Error parsing file:', error);
                alert('Error reading file. Please make sure it\'s a valid JSON file.');
            }
        };

        reader.readAsText(file);
        // Reset the file input so the same file can be uploaded again
        event.target.value = '';
    }

    toggleDarkMode() {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');

        // Update button text
        const darkModeBtn = document.querySelector('.dark-mode-btn');
        darkModeBtn.textContent = isDark ? '☀️ Light Mode' : '🌙 Dark Mode';

        // Save preference
        localStorage.setItem('dark-mode', isDark);
    }

    loadDarkMode() {
        const darkModeSetting = localStorage.getItem('dark-mode');

        // If no preference is saved, default to dark mode
        const isDark = darkModeSetting === null ? true : darkModeSetting === 'true';

        if (isDark) {
            document.body.classList.add('dark-mode');
        }
    }

    saveTasks() {
        try {
            localStorage.setItem('eisenhower-tasks', JSON.stringify(this.tasks));
        } catch (e) {
            console.error('Error saving tasks to localStorage:', e);
        }
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new EisenhowerMatrix();
});

// Add some sample tasks for demonstration
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        const matrix = new EisenhowerMatrix();

        // Add sample tasks if no tasks exist
        const totalTasks = Object.values(matrix.tasks).reduce((sum, tasks) => sum + tasks.length, 0);
        if (totalTasks === 0) {
            matrix.tasks.urgent_important.push('Fix critical bug in production');
            matrix.tasks.urgent_important.push('Complete project deadline today');

            matrix.tasks.not_urgent_important.push('Plan next quarter goals');
            matrix.tasks.not_urgent_important.push('Learn new programming language');

            matrix.tasks.urgent_not_important.push('Answer non-critical emails');
            matrix.tasks.urgent_not_important.push('Attend optional meeting');

            matrix.tasks.not_urgent_not_important.push('Organize desk');
            matrix.tasks.not_urgent_not_important.push('Browse social media');

            matrix.saveTasks();
            matrix.renderMatrix();
        }
    }, 100);
});