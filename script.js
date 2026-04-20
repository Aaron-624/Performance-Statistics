// 全局变量
let awards = [];
let categories = [];
let currentEditingId = null;
let selectedImages = [];
let modalSelectedImages = [];

// 初始化
function init() {
    loadData();
    renderCategories();
    renderAwardList();
    renderChart();
    setupEventListeners();
    showToast('欢迎使用个人获奖记录管理系统！', 'success');
}

// 从LocalStorage加载数据
function loadData() {
    const savedAwards = localStorage.getItem('awards');
    const savedCategories = localStorage.getItem('categories');
    
    if (savedAwards) {
        awards = JSON.parse(savedAwards);
    }
    
    if (savedCategories) {
        categories = JSON.parse(savedCategories);
    } else {
        // 默认分类
        categories = ['学术奖项', '体育奖项', '文艺奖项', '其他'];
        saveCategories();
    }
}

// 保存数据到LocalStorage
function saveAwards() {
    localStorage.setItem('awards', JSON.stringify(awards));
}

function saveCategories() {
    localStorage.setItem('categories', JSON.stringify(categories));
}

// 渲染分类下拉框
function renderCategories() {
    const categorySelect = document.getElementById('award-category');
    categorySelect.innerHTML = '<option value="">请选择分类</option>';
    
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        categorySelect.appendChild(option);
    });
}

// 渲染分类管理列表
function renderCategoryList() {
    const categoryList = document.getElementById('category-list');
    categoryList.innerHTML = '';
    
    categories.forEach((category, index) => {
        const li = document.createElement('li');
        li.className = 'category-item';
        li.innerHTML = `
            <span>${category}</span>
            <div>
                <button class="edit-category" onclick="editCategory(${index})">编辑</button>
                <button class="delete-category" onclick="deleteCategory(${index})">删除</button>
            </div>
        `;
        categoryList.appendChild(li);
    });
}

// 渲染获奖记录列表
function renderAwardList() {
    const awardList = document.getElementById('award-list');
    awardList.innerHTML = '';
    
    if (awards.length === 0) {
        awardList.innerHTML = '<p style="text-align: center; color: #999; grid-column: 1 / -1;">暂无获奖记录</p>';
        return;
    }
    
    awards.forEach(award => {
        const card = document.createElement('div');
        card.className = 'award-card';
        
        // 格式化日期
        const date = new Date(award.date);
        const formattedDate = date.toISOString().split('T')[0];
        
        // 渲染图片
        let imageHtml = '';
        if (award.images && award.images.length > 0) {
            imageHtml = '<div class="card-images">';
            award.images.forEach((image, idx) => {
                imageHtml += `
                    <div class="card-image" onclick="previewImage('${image}')">
                        <img src="${image}" alt="图片 ${idx + 1}">
                    </div>
                `;
            });
            imageHtml += '</div>';
        }
        
        card.innerHTML = `
            <h3>${award.name || '未命名奖项'}</h3>
            <p><strong>日期：</strong>${formattedDate}</p>
            <p><strong>分类：</strong>${award.category}</p>
            <p><strong>颁发机构：</strong>${award.organization}</p>
            ${award.level ? `<p><strong>级别：</strong>${award.level}</p>` : ''}
            ${award.note ? `<p><strong>备注：</strong>${award.note}</p>` : ''}
            ${imageHtml}
            <div class="card-actions">
                <button class="edit-btn" onclick="editAward('${award.id}')">编辑</button>
                <button class="delete-btn" onclick="confirmDelete('${award.id}')">删除</button>
            </div>
        `;
        
        awardList.appendChild(card);
    });
}

// 渲染图表
function renderChart() {
    const ctx = document.getElementById('award-chart').getContext('2d');
    
    // 按年月分组统计
    const monthlyData = {};
    awards.forEach(award => {
        if (award.date) {
            const date = new Date(award.date);
            const yearMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            monthlyData[yearMonth] = (monthlyData[yearMonth] || 0) + 1;
        }
    });
    
    // 生成图表数据
    const labels = Object.keys(monthlyData).sort();
    const data = labels.map(label => monthlyData[label]);
    
    // 销毁旧图表
    if (window.awardChart) {
        window.awardChart.destroy();
    }
    
    // 获取当前主题
    const isDarkTheme = document.body.className === 'dark';
    
    // 创建新图表
    window.awardChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: '获奖数量',
                data: data,
                backgroundColor: isDarkTheme ? '#10b981' : '#4f46e5',
                borderColor: isDarkTheme ? '#059669' : '#4338ca',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0,
                        color: isDarkTheme ? '#f1f5f9' : '#1e293b'
                    },
                    grid: {
                        color: isDarkTheme ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'
                    }
                },
                x: {
                    ticks: {
                        color: isDarkTheme ? '#f1f5f9' : '#1e293b'
                    },
                    grid: {
                        color: isDarkTheme ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

// 设置事件监听器
function setupEventListeners() {
    // 表单提交
    document.getElementById('award-form').addEventListener('submit', function(e) {
        e.preventDefault();
        saveAward();
    });
    
    // 取消编辑
    document.getElementById('cancel-edit').addEventListener('click', cancelEdit);
    
    // 管理分类按钮
    document.getElementById('manage-categories').addEventListener('click', function() {
        renderCategoryList();
        document.getElementById('category-modal').style.display = 'block';
    });
    
    // 关闭分类弹窗
    document.getElementById('close-category-modal').addEventListener('click', function() {
        document.getElementById('category-modal').style.display = 'none';
    });
    
    // 添加分类
    document.getElementById('add-category').addEventListener('click', addCategory);
    
    // 图片上传
    document.getElementById('award-images').addEventListener('change', handleImageUpload);
    
    // 主题切换
    document.getElementById('toggle-theme').addEventListener('click', toggleTheme);
    
    // 导出Excel
    document.getElementById('export-excel').addEventListener('click', exportExcel);
    
    // 导出ZIP
    document.getElementById('export-zip').addEventListener('click', exportZip);
    
    // 导入Excel
    document.getElementById('import-excel').addEventListener('click', function() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.xlsx, .xls';
        input.onchange = function(e) {
            importExcel(e.target.files[0]);
        };
        input.click();
    });
    
    // 下载模板
    document.getElementById('download-template').addEventListener('click', downloadTemplate);
    
    // 关闭图片预览
    document.querySelector('#image-modal .close').addEventListener('click', function() {
        document.getElementById('image-modal').style.display = 'none';
    });
    
    // 确认删除
    document.getElementById('confirm-delete').addEventListener('click', function() {
        deleteAward(currentEditingId);
        document.getElementById('confirm-modal').style.display = 'none';
    });
    
    // 取消删除
    document.getElementById('cancel-delete').addEventListener('click', function() {
        document.getElementById('confirm-modal').style.display = 'none';
    });
    
    // 点击弹窗外部关闭
    window.addEventListener('click', function(e) {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            if (e.target === modal) {
                modal.style.display = 'none';
            }
        });
    });
    
    // 初始化主题
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.body.className = savedTheme;
    
    // 初始化主题切换按钮图标和颜色
    const themeToggleBtn = document.getElementById('toggle-theme');
    const themeIcon = themeToggleBtn.querySelector('i');
    if (savedTheme === 'dark') {
        themeIcon.className = 'fas fa-moon';
        themeToggleBtn.style.backgroundColor = '#1e293b';
        themeToggleBtn.style.color = '#f1f5f9';
    } else {
        themeIcon.className = 'fas fa-sun';
        themeToggleBtn.style.backgroundColor = '#fbbf24';
        themeToggleBtn.style.color = '#1e293b';
    }
    
    // API配置按钮点击事件
    document.getElementById('ai-config').addEventListener('click', function() {
        document.getElementById('ai-config-modal').style.display = 'block';
    });
    
    // 添加获奖记录弹窗
    document.getElementById('add-award').addEventListener('click', function() {
        // 点击添加按钮时弹出API配置弹窗
        document.getElementById('ai-config-modal').style.display = 'block';
    });
    document.getElementById('close-modal').addEventListener('click', closeAddAwardModal);
    document.getElementById('cancel-add').addEventListener('click', closeAddAwardModal);
    document.getElementById('add-award-form').addEventListener('submit', function(e) {
        e.preventDefault();
        saveModalAward();
    });
    
    // 从AI配置弹窗打开添加获奖记录弹窗
    document.getElementById('add-award-from-config').addEventListener('click', function() {
        // 关闭AI配置弹窗
        document.getElementById('ai-config-modal').style.display = 'none';
        // 打开添加获奖记录弹窗
        openAddAwardModal();
    });
    
    // 弹窗图片上传
    document.getElementById('modal-award-images').addEventListener('change', handleModalImageUpload);
}

// 保存获奖记录
function saveAward() {
    const id = document.getElementById('award-id').value;
    const date = document.getElementById('award-date').value;
    const name = document.getElementById('award-name').value;
    const category = document.getElementById('award-category').value;
    const organization = document.getElementById('award-organization').value;
    const level = document.getElementById('award-level').value;
    const note = document.getElementById('award-note').value;
    
    // 验证必填项
    if (!category || !organization) {
        showToast('请填写必填项：奖项分类和颁发机构', 'error');
        return;
    }
    
    const awardData = {
        date,
        name,
        category,
        organization,
        level,
        note,
        images: selectedImages
    };
    
    if (id) {
        // 更新现有记录
        const index = awards.findIndex(award => award.id === id);
        if (index !== -1) {
            awards[index] = { ...awards[index], ...awardData };
            showToast('获奖记录更新成功！', 'success');
        }
    } else {
        // 创建新记录
        const newAward = {
            id: generateId(),
            ...awardData
        };
        awards.push(newAward);
        showToast('获奖记录添加成功！', 'success');
    }
    
    saveAwards();
    renderAwardList();
    renderChart();
    resetForm();
}

// 编辑获奖记录
function editAward(id) {
    const award = awards.find(award => award.id === id);
    if (award) {
        currentEditingId = id;
        document.getElementById('award-id').value = award.id;
        document.getElementById('award-date').value = award.date;
        document.getElementById('award-name').value = award.name;
        document.getElementById('award-category').value = award.category;
        document.getElementById('award-organization').value = award.organization;
        document.getElementById('award-level').value = award.level;
        document.getElementById('award-note').value = award.note;
        
        // 回显图片
        selectedImages = award.images || [];
        renderImagePreview();
        
        // 滚动到表单区域
        document.querySelector('.form-section').scrollIntoView({ behavior: 'smooth' });
        showToast('请编辑获奖记录', 'info');
    }
}

// 取消编辑
function cancelEdit() {
    resetForm();
    showToast('编辑已取消', 'info');
}

// 重置表单
function resetForm() {
    document.getElementById('award-form').reset();
    document.getElementById('award-id').value = '';
    currentEditingId = null;
    selectedImages = [];
    renderImagePreview();
}

// 确认删除
function confirmDelete(id) {
    currentEditingId = id;
    document.getElementById('confirm-modal').style.display = 'block';
}

// 删除获奖记录
function deleteAward(id) {
    awards = awards.filter(award => award.id !== id);
    saveAwards();
    renderAwardList();
    renderChart();
    showToast('获奖记录删除成功！', 'success');
}

// 处理图片上传
function handleImageUpload(e) {
    const files = e.target.files;
    if (files.length > 0) {
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            
            // 检查文件大小
            if (file.size > 10 * 1024 * 1024) {
                showToast('图片大小不能超过10MB', 'error');
                continue;
            }
            
            // 检查图片数量
            if (selectedImages.length >= 5) {
                showToast('最多只能上传5张图片', 'error');
                break;
            }
            
            const reader = new FileReader();
            reader.onload = function(e) {
                selectedImages.push(e.target.result);
                renderImagePreview();
            };
            reader.readAsDataURL(file);
        }
    }
}

// 渲染图片预览
function renderImagePreview() {
    const previewContainer = document.getElementById('image-preview');
    previewContainer.innerHTML = '';
    
    selectedImages.forEach((image, index) => {
        const imageItem = document.createElement('div');
        imageItem.className = 'image-item';
        imageItem.innerHTML = `
            <img src="${image}" alt="图片 ${index + 1}" onclick="previewImage('${image}')">
            <button class="delete-img" onclick="deleteImage(${index})">×</button>
        `;
        previewContainer.appendChild(imageItem);
    });
}

// 删除图片
function deleteImage(index) {
    selectedImages.splice(index, 1);
    renderImagePreview();
}

// 预览图片
function previewImage(imageSrc) {
    const modal = document.getElementById('image-modal');
    const previewImage = document.getElementById('preview-image');
    previewImage.src = imageSrc;
    modal.style.display = 'block';
}

// 添加分类
function addCategory() {
    const newCategoryInput = document.getElementById('new-category');
    const newCategory = newCategoryInput.value.trim();
    
    if (newCategory) {
        if (!categories.includes(newCategory)) {
            categories.push(newCategory);
            saveCategories();
            renderCategories();
            renderCategoryList();
            newCategoryInput.value = '';
            showToast('分类添加成功！', 'success');
        } else {
            showToast('分类已存在', 'error');
        }
    } else {
        showToast('请输入分类名称', 'error');
    }
}

// 编辑分类
function editCategory(index) {
    const newCategory = prompt('请输入新的分类名称', categories[index]);
    if (newCategory && newCategory.trim()) {
        if (!categories.includes(newCategory.trim()) || categories[index] === newCategory.trim()) {
            categories[index] = newCategory.trim();
            saveCategories();
            renderCategories();
            renderCategoryList();
            showToast('分类更新成功！', 'success');
        } else {
            showToast('分类已存在', 'error');
        }
    }
}

// 删除分类
function deleteCategory(index) {
    const category = categories[index];
    const confirmDelete = window.confirm(`确定要删除分类 "${category}" 吗？\n\n删除后，该分类下的所有获奖记录将被移至 "其他" 分类。`);
    
    if (confirmDelete) {
        // 迁移数据
        awards.forEach(award => {
            if (award.category === category) {
                award.category = '其他';
            }
        });
        
        // 删除分类
        categories.splice(index, 1);
        saveCategories();
        saveAwards();
        renderCategories();
        renderCategoryList();
        renderAwardList();
        showToast('分类删除成功！', 'success');
    }
}

// 切换主题
function toggleTheme() {
    const currentTheme = document.body.className;
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.body.className = newTheme;
    localStorage.setItem('theme', newTheme);
    
    // 更新主题切换按钮图标
    const themeToggleBtn = document.getElementById('toggle-theme');
    const themeIcon = themeToggleBtn.querySelector('i');
    if (newTheme === 'dark') {
        themeIcon.className = 'fas fa-moon';
        themeToggleBtn.style.backgroundColor = '#1e293b';
        themeToggleBtn.style.color = '#f1f5f9';
    } else {
        themeIcon.className = 'fas fa-sun';
        themeToggleBtn.style.backgroundColor = '#fbbf24';
        themeToggleBtn.style.color = '#1e293b';
    }
    
    renderChart(); // 重新渲染图表以适配主题
    showToast(`已切换到${newTheme === 'light' ? '浅色' : '深色'}主题`, 'success');
}

// 打开添加获奖记录弹窗
function openAddAwardModal() {
    // 重置表单
    document.getElementById('add-award-form').reset();
    document.getElementById('modal-award-id').value = '';
    modalSelectedImages = [];
    renderModalImagePreview();
    
    // 填充分类下拉框
    populateModalCategoryDropdown();
    
    // 显示弹窗
    document.getElementById('add-award-modal').style.display = 'block';
}

// 关闭添加获奖记录弹窗
function closeAddAwardModal() {
    document.getElementById('add-award-modal').style.display = 'none';
}

// 填充弹窗分类下拉框
function populateModalCategoryDropdown() {
    const select = document.getElementById('modal-award-category');
    select.innerHTML = '<option value="">请选择分类</option>';
    
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        select.appendChild(option);
    });
}

// 处理弹窗图片上传
function handleModalImageUpload(e) {
    const files = e.target.files;
    if (files.length === 0) return;
    
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith('image/')) continue;
        
        const reader = new FileReader();
        reader.onload = function(e) {
            modalSelectedImages.push(e.target.result);
            renderModalImagePreview();
        };
        reader.readAsDataURL(file);
    }
}

// 渲染弹窗图片预览
function renderModalImagePreview() {
    const previewContainer = document.getElementById('modal-image-preview');
    previewContainer.innerHTML = '';
    
    modalSelectedImages.forEach((image, index) => {
        const previewDiv = document.createElement('div');
        previewDiv.className = 'preview-image';
        previewDiv.innerHTML = `
            <img src="${image}" alt="预览">
            <button class="remove-image" onclick="removeModalImage(${index})">&times;</button>
        `;
        previewContainer.appendChild(previewDiv);
    });
}

// 移除弹窗图片
function removeModalImage(index) {
    modalSelectedImages.splice(index, 1);
    renderModalImagePreview();
}

// 保存弹窗获奖记录
function saveModalAward() {
    const id = document.getElementById('modal-award-id').value;
    const date = document.getElementById('modal-award-date').value;
    const name = document.getElementById('modal-award-name').value;
    const category = document.getElementById('modal-award-category').value;
    const organization = document.getElementById('modal-award-organization').value;
    const level = document.getElementById('modal-award-level').value;
    const note = document.getElementById('modal-award-note').value;
    
    // 验证表单
    if (!date || !name || !category || !organization || !level) {
        showToast('请填写所有必填字段', 'error');
        return;
    }
    
    if (id) {
        // 编辑现有记录
        const award = awards.find(award => award.id === id);
        if (award) {
            award.date = date;
            award.name = name;
            award.category = category;
            award.organization = organization;
            award.level = level;
            award.note = note;
            award.images = modalSelectedImages;
        }
    } else {
        // 添加新记录
        const newAward = {
            id: generateId(),
            date: date,
            name: name,
            category: category,
            organization: organization,
            level: level,
            note: note,
            images: modalSelectedImages
        };
        awards.push(newAward);
    }
    
    // 保存数据
    saveAwards();
    renderAwardList();
    renderChart();
    closeAddAwardModal();
    showToast('保存成功！', 'success');
}

// 导出Excel
function exportExcel() {
    // 这里使用简化的Excel导出，实际项目中可以使用更专业的库
    let csvContent = "数据类型,获奖日期,奖项名称,奖项分类,颁发机构,奖项级别,备注\n";
    
    awards.forEach(award => {
        const row = [
            '获奖记录',
            award.date || '',
            award.name || '',
            award.category || '',
            award.organization || '',
            award.level || '',
            award.note || ''
        ];
        csvContent += row.map(cell => `"${cell}"`).join(',') + '\n';
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `获奖记录_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    showToast('Excel导出成功！', 'success');
}

// 导出ZIP
function exportZip() {
    showToast('ZIP导出功能开发中...', 'info');
    // 实际项目中可以使用JSZip库实现
}

// 导入Excel
function importExcel(file) {
    showToast('Excel导入功能开发中...', 'info');
    // 实际项目中可以使用xlsx库实现
}

// 下载模板
function downloadTemplate() {
    const templateContent = "数据类型,获奖日期,奖项名称,奖项分类,颁发机构,奖项级别,备注\n";
    const blob = new Blob([templateContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = '获奖记录模板.csv';
    link.click();
    showToast('模板下载成功！', 'success');
}

// 生成唯一ID
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// 显示提示
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    setTimeout(() => {
        toast.className = 'toast';
    }, 3000);
}

// 页面加载完成后初始化
window.onload = init;