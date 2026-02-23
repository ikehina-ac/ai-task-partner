document.addEventListener('DOMContentLoaded', () => {
    const taskList = document.getElementById('task-list');
    const timeline = document.getElementById('timeline');
    const addTaskBtn = document.getElementById('add-task-btn');
    const modalOverlay = document.getElementById('modal-overlay');
    const modalCancel = document.getElementById('modal-cancel');
    const modalSubmit = document.getElementById('modal-submit');
    const aiPlanBtn = document.getElementById('ai-plan-btn');
    const filterButtons = document.querySelectorAll('.filter-controls span');

    // Custom Category Elements
    const categorySelect = document.getElementById('task-category');
    const newCategoryInput = document.getElementById('new-category-name');
    const addCategoryBtn = document.getElementById('add-category-btn');

    // Data Structure
    let customCategories = ['admin', 'learning', 'project'];
    let tasks = [
        {
            id: '1',
            title: 'プロジェクトのキックオフ',
            category: 'project',
            priority: 'medium',
            deadline: '2026-03-01',
            subtasks: [
                {
                    id: '1-1',
                    text: '関係者への連絡',
                    aiExpert: false,
                    scheduledSlot: null,
                    duration: 1,
                    framework: 'PREP',
                    aiModel: '-',
                    prompt: 'キックオフ会議の案内を作成してください。',
                    deadline: ''
                }
            ]
        }
    ];

    let currentFilters = { category: 'all', priority: 'all' };

    // --- Category Management ---
    function updateCategoryDropdown() {
        // Keep standard ones and add custom ones
        const currentVal = categorySelect.value;
        categorySelect.innerHTML = '';
        customCategories.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat;
            opt.textContent = getCategoryDisplay(cat);
            categorySelect.appendChild(opt);
        });
        if (customCategories.includes(currentVal)) {
            categorySelect.value = currentVal;
        }
    }

    function getCategoryDisplay(cat) {
        const mapping = {
            'admin': '事務・業務',
            'learning': '学習・研究',
            'project': 'プロジェクト'
        };
        return mapping[cat] || cat;
    }

    addCategoryBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const newCat = newCategoryInput.value.trim();
        if (newCat && !customCategories.includes(newCat)) {
            customCategories.push(newCat);
            updateCategoryDropdown();
            categorySelect.value = newCat;
            newCategoryInput.value = '';
        }
    });

    // --- Core Logic ---

    function initTimeline() {
        timeline.innerHTML = '';
        for (let i = 0; i < 48; i++) {
            const slot = document.createElement('div');
            slot.className = 'time-slot' + (i % 2 !== 0 ? ' half-hour' : '');
            slot.dataset.slot = i;
            if (i % 2 === 0) {
                slot.innerHTML = `<span class="time-label">${i / 2}:00</span>`;
            } else {
                slot.innerHTML = `<span class="time-label" style="opacity: 0.3">${Math.floor(i / 2)}:30</span>`;
            }
            slot.addEventListener('dragover', (e) => { e.preventDefault(); slot.style.background = 'rgba(99, 102, 241, 0.1)'; });
            slot.addEventListener('dragleave', () => { slot.style.background = ''; });
            slot.addEventListener('drop', (e) => {
                e.preventDefault();
                slot.style.background = '';
                const rawData = e.dataTransfer.getData('taskData');
                if (!rawData) return;
                const data = JSON.parse(rawData);
                placeSubtask(data.parentTaskId, data.subtaskId, i);
            });
            timeline.appendChild(slot);
        }
    }

    function renderTaskPool() {
        taskList.innerHTML = '';
        const filteredTasks = tasks.filter(task => {
            const categoryMatch = currentFilters.category === 'all' || task.category === currentFilters.category;
            const priorityMatch = currentFilters.priority === 'all' || task.priority === currentFilters.priority;
            return categoryMatch && priorityMatch;
        });

        filteredTasks.forEach(task => {
            const container = document.createElement('div');
            container.className = 'task-group glass';
            container.style.padding = '1.25rem';
            container.style.marginBottom = '1.5rem';
            container.style.borderRadius = '20px';
            container.style.position = 'relative';
            container.style.border = `2px solid ${task.priority === 'high' ? 'rgba(239, 68, 68, 0.3)' : 'var(--glass-border)'}`;

            container.innerHTML = `
                <div class="task-card-header">
                    <span class="category-tag">${getCategoryDisplay(task.category)}</span>
                    <span class="priority-badge ${task.priority}">${task.priority.toUpperCase()}</span>
                    <button class="btn-icon delete-main-task" style="margin-left: auto; font-size: 0.8rem">✕</button>
                </div>
                <h3 style="margin: 0.5rem 0 0.2rem 0">${task.title}</h3>
                <div style="font-size: 0.7rem; color: var(--text-dim); margin-bottom: 1rem">
                    ${task.deadline ? `📅 期限: ${task.deadline}` : ''}
                </div>
                <div class="subtasks-container"></div>
                <div class="add-subtask-container">
                    <input type="text" class="add-subtask-input" placeholder="タスク..." style="flex: 2">
                    <input type="date" class="add-subtask-deadline" title="小タスク期限" style="flex: 1; font-size: 0.7rem; border-radius: 6px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.2); color: white">
                    <button class="btn-add-inline">＋</button>
                </div>
            `;

            // Delete Main Task
            container.querySelector('.delete-main-task').addEventListener('click', () => {
                if (confirm('タスク全体を削除しますか？')) {
                    tasks = tasks.filter(t => t.id !== task.id);
                    renderTaskPool();
                    renderTimeline();
                }
            });

            const subContainer = container.querySelector('.subtasks-container');
            task.subtasks.forEach((sub, index) => {
                const subEl = document.createElement('div');
                subEl.className = `subtask-card ${sub.scheduledSlot !== null ? 'scheduled' : ''}`;
                subEl.draggable = true;
                subEl.innerHTML = `
                    <div style="display: flex; gap: 0.75rem; flex: 1; align-items: flex-start">
                        <input type="checkbox" class="ai-expert-toggle" ${sub.aiExpert ? 'checked' : ''}>
                        <div style="display: flex; flex-direction: column; gap: 2px">
                            <span style="font-weight: 600; font-size: 0.9rem">${sub.text}</span>
                            <div class="subtask-meta">
                                ${sub.framework && sub.framework !== '-' ? `<span>💠 ${sub.framework}</span>` : ''}
                                ${sub.aiModel && sub.aiModel !== '-' ? `<span>🤖 ${sub.aiModel}</span>` : ''}
                                <span>⏱️ ${sub.duration * 30}分</span>
                                ${sub.deadline ? `<span style="border-color: #f59e0b; color: #f59e0b">📅 ${sub.deadline}</span>` : ''}
                                ${sub.deadlineStr && sub.deadlineStr !== '-' ? `<span style="border-color: #ec4899; color: #ec4899">🏁 ${sub.deadlineStr}</span>` : ''}
                            </div>
                            ${sub.prompt && sub.prompt !== '-' ? `
                                <div class="prompt-trigger" onclick="alert('【AIプロンプト】\\n${sub.prompt.replace(/\n/g, '\\\\n')}')">📝 プロンプトを表示</div>
                            ` : ''}
                        </div>
                    </div>
                    <button class="btn-icon delete-subtask" style="opacity: 0.5; font-size: 0.7rem">✕</button>
                `;

                // Subtask Delete
                subEl.querySelector('.delete-subtask').addEventListener('click', (e) => {
                    e.stopPropagation();
                    task.subtasks.splice(index, 1);
                    renderTaskPool();
                    renderTimeline();
                });

                // AI Expert Toggle
                const toggle = subEl.querySelector('.ai-expert-toggle');
                toggle.addEventListener('change', (e) => {
                    sub.aiExpert = e.target.checked;
                    renderTaskPool();
                });

                // Drag Logic
                subEl.addEventListener('dragstart', (e) => {
                    const taskData = { type: 'subtask', parentTaskId: task.id, subtaskId: sub.id, index: index };
                    e.dataTransfer.setData('taskData', JSON.stringify(taskData));
                });

                // Reorder
                subEl.addEventListener('dragover', (e) => { e.preventDefault(); subEl.style.borderTop = '2px solid var(--primary)'; });
                subEl.addEventListener('dragleave', () => { subEl.style.borderTop = ''; });
                subEl.addEventListener('drop', (e) => {
                    e.preventDefault();
                    subEl.style.borderTop = '';
                    const rawData = e.dataTransfer.getData('taskData');
                    if (!rawData) return;
                    const data = JSON.parse(rawData);
                    if (data.type === 'subtask' && data.parentTaskId === task.id) {
                        const [movedItem] = task.subtasks.splice(data.index, 1);
                        task.subtasks.splice(index, 0, movedItem);
                        renderTaskPool();
                    }
                });

                subContainer.appendChild(subEl);
            });

            // Add Manual Subtask Action
            const addBtn = container.querySelector('.btn-add-inline');
            const addInput = container.querySelector('.add-subtask-input');
            const dateInput = container.querySelector('.add-subtask-deadline');
            const addFn = () => {
                const text = addInput.value.trim();
                const dline = dateInput.value;
                if (text) {
                    task.subtasks.push({
                        id: `${task.id}-${Date.now()}`,
                        text: text,
                        aiExpert: false,
                        scheduledSlot: null,
                        duration: 1,
                        framework: '-',
                        aiModel: '-',
                        prompt: '-',
                        deadline: dline
                    });
                    renderTaskPool();
                }
            };
            addBtn.addEventListener('click', addFn);
            addInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') addFn(); });

            taskList.appendChild(container);
        });
    }

    function placeSubtask(parentId, subId, slotIndex) {
        const task = tasks.find(t => t.id === parentId);
        const sub = task.subtasks.find(s => s.id === subId);
        sub.scheduledSlot = slotIndex;
        renderTimeline();
        renderTaskPool();
    }

    function renderTimeline() {
        document.querySelectorAll('.placed-block').forEach(b => b.remove());
        tasks.forEach(task => {
            task.subtasks.forEach(sub => {
                if (sub.scheduledSlot !== null) {
                    const slotEl = timeline.querySelector(`.time-slot[data-slot="${sub.scheduledSlot}"]`);
                    if (!slotEl) return;
                    const block = document.createElement('div');
                    block.className = 'placed-block';
                    block.style.height = (sub.duration * 40 - 4) + 'px';
                    block.draggable = true;
                    block.innerHTML = `
                        <div class="placed-block-title">${sub.text}</div>
                        <div class="placed-block-actions">
                            <button class="btn-icon delete-btn">✕</button>
                        </div>
                        <div class="resizer-handle"></div>
                    `;
                    block.addEventListener('dragstart', (e) => {
                        const taskData = { type: 'move', parentTaskId: task.id, subtaskId: sub.id };
                        e.dataTransfer.setData('taskData', JSON.stringify(taskData));
                    });
                    block.querySelector('.delete-btn').addEventListener('click', () => {
                        sub.scheduledSlot = null;
                        renderTimeline();
                        renderTaskPool();
                    });
                    // Resize Logic
                    const resizer = block.querySelector('.resizer-handle');
                    resizer.addEventListener('mousedown', (e) => {
                        e.stopPropagation();
                        let startY = e.pageY, startDuration = sub.duration;
                        const onMouseMove = (moveE) => {
                            const newDuration = Math.max(1, startDuration + Math.round((moveE.pageY - startY) / 40));
                            if (newDuration !== sub.duration) {
                                sub.duration = newDuration;
                                block.style.height = (sub.duration * 40 - 4) + 'px';
                                renderTaskPool();
                            }
                        };
                        const onMouseUp = () => { document.removeEventListener('mousemove', onMouseMove); document.removeEventListener('mouseup', onMouseUp); };
                        document.addEventListener('mousemove', onMouseMove);
                        document.addEventListener('mouseup', onMouseUp);
                    });
                    slotEl.appendChild(block);
                }
            });
        });
    }

    // Modal Interaction
    addTaskBtn.addEventListener('click', () => {
        updateCategoryDropdown();
        modalOverlay.classList.remove('hidden');
    });
    modalCancel.addEventListener('click', () => { modalOverlay.classList.add('hidden'); });

    modalSubmit.addEventListener('click', () => {
        const title = document.getElementById('task-title').value;
        const category = document.getElementById('task-category').value;
        const priority = document.getElementById('task-priority').value;
        const deadline = document.getElementById('task-deadline').value;
        const importData = document.getElementById('task-import-data').value;

        if (!title) {
            alert('メインタスク名を入力してください');
            return;
        }

        const subtasks = parseImportData(importData);
        if (subtasks.length === 0) {
            alert('インポートデータが空か正しくありません');
            return;
        }

        const newTask = {
            id: Date.now().toString(),
            title, category, priority, deadline,
            subtasks: subtasks
        };
        tasks.push(newTask);
        renderTaskPool();
        modalOverlay.classList.add('hidden');

        // Reset
        document.getElementById('task-title').value = '';
        document.getElementById('task-import-data').value = '';
    });

    function parseImportData(data) {
        if (!data.trim()) return [];
        const lines = data.trim().split('\n');
        const subtasks = [];
        const baseId = Date.now();
        const firstLine = lines[0];
        let delimiter = '\t';
        if (firstLine.includes(',') && !firstLine.includes('\t')) delimiter = ',';

        lines.forEach((line, index) => {
            if (!line.trim()) return;
            if (index === 0 && (line.includes('No') || line.includes('内容'))) return;
            const cols = line.split(delimiter);
            if (cols.length < 2) return;
            const text = cols[1] ? cols[1].trim() : `Task ${index + 1}`;
            const assignee = cols[2] ? cols[2].trim() : '人間';
            const framework = cols[3] ? cols[3].trim() : '-';
            const aiModel = cols[4] ? cols[4].trim() : '-';
            const prompt = cols[5] ? cols[5].trim() : '-';
            const deadlineStr = cols[6] ? cols[6].trim() : '-';

            subtasks.push({
                id: `${baseId}-${index}`,
                text: text,
                aiExpert: assignee.toLowerCase().includes('ai'),
                scheduledSlot: null,
                duration: 1,
                framework: framework,
                aiModel: aiModel,
                prompt: prompt,
                deadline: '',
                deadlineStr: deadlineStr
            });
        });
        return subtasks;
    }

    // Filtering logic
    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const filter = btn.dataset.filter;
            const type = btn.dataset.type;
            if (filter === 'all') {
                currentFilters = { category: 'all', priority: 'all' };
            } else if (type === 'category') {
                currentFilters.category = filter;
            } else if (type === 'priority') {
                currentFilters.priority = filter;
            }
            renderTaskPool();
        });
    });

    aiPlanBtn.addEventListener('click', () => {
        let currentSlot = 18; // 9:00 AM
        tasks.forEach(task => { task.subtasks.forEach(sub => { if (sub.scheduledSlot === null && currentSlot < 48) { sub.scheduledSlot = currentSlot; currentSlot += sub.duration; } }); });
        renderTimeline(); renderTaskPool();
    });

    initTimeline();
    renderTaskPool();
});
