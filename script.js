// Global State
let expenses = JSON.parse(localStorage.getItem('expenses')) || [];
let budget = parseFloat(localStorage.getItem('monthlyBudget')) || 0;
let expenseChart = null;

// DOM Elements
const expDate = document.getElementById('expDate');
const expDesc = document.getElementById('expDesc');
const expCategory = document.getElementById('expCategory');
const expAmount = document.getElementById('expAmount');
const editId = document.getElementById('editId');
const form = document.getElementById('expenseForm');
const submitBtn = document.getElementById('submitBtn');
const cancelBtn = document.getElementById('cancelBtn');
const formTitle = document.getElementById('formTitle');
const budgetInput = document.getElementById('budgetInput');
const saveBudgetBtn = document.getElementById('saveBudgetBtn');
const monthFilter = document.getElementById('monthFilter');

// Set default date to today
expDate.valueAsDate = new Date();

// Initialize App
function init() {
    budgetInput.value = budget > 0 ? budget : '';
    updateMonthFilterOptions();
    
    // Set default filter to current month if available
    const currentMonthKey = new Date().toISOString().substring(0, 7); // YYYY-MM
    if (Array.from(monthFilter.options).some(opt => opt.value === currentMonthKey)) {
        monthFilter.value = currentMonthKey;
    }
    
    renderApp();
}

// Format currency
const formatMoney = (amount) => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR'
    }).format(amount);
};

// Main render function
function renderApp() {
    const filterValue = monthFilter.value;
    
    // Filter expenses based on selected month
    let filteredExpenses = expenses;
    if (filterValue !== 'all') {
        filteredExpenses = expenses.filter(exp => exp.date.startsWith(filterValue));
    }
    
    // Sort descending by date
    filteredExpenses.sort((a, b) => new Date(b.date) - new Date(a.date));

    renderTable(filteredExpenses);
    updateSummary(filteredExpenses, filterValue);
    renderChart(filteredExpenses);
    
    localStorage.setItem('expenses', JSON.stringify(expenses));
}

// Generate Month Filter options dynamically
function updateMonthFilterOptions() {
    const months = new Set();
    expenses.forEach(exp => {
        months.add(exp.date.substring(0, 7)); // Get YYYY-MM
    });
    
    // Keep 'all' option, clear rest
    monthFilter.innerHTML = '<option value="all">All Time</option>';
    
    Array.from(months).sort().reverse().forEach(month => {
        const [year, monthNum] = month.split('-');
        const date = new Date(year, monthNum - 1);
        const monthName = date.toLocaleString('default', { month: 'long', year: 'numeric' });
        
        const option = document.createElement('option');
        option.value = month;
        option.textContent = monthName;
        monthFilter.appendChild(option);
    });
}

// Render the expense table
function renderTable(displayExpenses) {
    const list = document.getElementById('expenseList');
    const emptyState = document.getElementById('emptyState');
    
    list.innerHTML = '';
    
    if (displayExpenses.length === 0) {
        emptyState.style.display = 'block';
        return;
    }
    
    emptyState.style.display = 'none';
    
    displayExpenses.forEach(exp => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${exp.date}</td>
            <td>${exp.desc}</td>
            <td><span class="category-badge">${exp.category}</span></td>
            <td>${formatMoney(exp.amount)}</td>
            <td class="action-btns">
                <button onclick="editExpense('${exp.id}')" class="secondary">Edit</button>
                <button onclick="deleteExpense('${exp.id}')" class="danger">Delete</button>
            </td>
        `;
        list.appendChild(tr);
    });
}

// Update summary cards and budget limits
function updateSummary(displayExpenses, filterValue) {
    const totalSpent = displayExpenses.reduce((sum, exp) => sum + exp.amount, 0);
    document.getElementById('monthlyTotal').innerText = formatMoney(totalSpent);
    
    const budgetCard = document.getElementById('budgetCard');
    const budgetRemaining = document.getElementById('budgetRemaining');
    
    // Budget only makes sense for monthly view, not "all time"
    if (budget > 0 && filterValue !== 'all') {
        const remaining = budget - totalSpent;
        budgetRemaining.innerText = formatMoney(remaining);
        
        if (remaining < 0) {
            budgetCard.classList.add('over-budget');
        } else {
            budgetCard.classList.remove('over-budget');
        }
    } else {
        budgetRemaining.innerText = budget > 0 ? "Select Month" : "Not Set";
        budgetCard.classList.remove('over-budget');
    }
}

// Render Chart.js visualization
function renderChart(displayExpenses) {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    
    // Aggregate by category
    const categoryTotals = {};
    displayExpenses.forEach(exp => {
        categoryTotals[exp.category] = (categoryTotals[exp.category] || 0) + exp.amount;
    });
    
    const labels = Object.keys(categoryTotals);
    const data = Object.values(categoryTotals);
    
    // Colors matching categories conceptually
    const colors = ['#e74c3c', '#3498db', '#f1c40f', '#9b59b6', '#2ecc71', '#e67e22', '#95a5a6'];

    if (expenseChart) {
        expenseChart.destroy();
    }

    if (data.length === 0) {
        // Clear chart if no data
        return;
    }

    expenseChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors.slice(0, labels.length),
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                }
            }
        }
    });
}

// Handle Form Submission (Add / Edit)
form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const newExp = {
        id: editId.value || Date.now().toString(),
        date: expDate.value,
        desc: expDesc.value,
        category: expCategory.value,
        amount: parseFloat(expAmount.value)
    };
    
    if (editId.value) {
        // Update
        expenses = expenses.map(exp => exp.id === newExp.id ? newExp : exp);
    } else {
        // Add
        expenses.push(newExp);
    }
    
    resetForm();
    updateMonthFilterOptions();
    
    // Auto-select the month of the newly added expense to show it immediately
    monthFilter.value = newExp.date.substring(0, 7);
    
    renderApp();
});

// Edit Expense
window.editExpense = (id) => {
    const exp = expenses.find(e => e.id === id);
    if (!exp) return;
    
    expDate.value = exp.date;
    expDesc.value = exp.desc;
    expCategory.value = exp.category;
    expAmount.value = exp.amount;
    editId.value = exp.id;
    
    formTitle.innerText = "Edit Expense";
    submitBtn.innerText = "Update Expense";
    cancelBtn.classList.remove('hidden');
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

// Delete Expense
window.deleteExpense = (id) => {
    if(confirm('Are you sure you want to delete this expense?')) {
        expenses = expenses.filter(e => e.id !== id);
        updateMonthFilterOptions();
        renderApp();
    }
};

// Reset Form
function resetForm() {
    form.reset();
    editId.value = '';
    expDate.valueAsDate = new Date();
    formTitle.innerText = "Add New Expense";
    submitBtn.innerText = "Add Expense";
    cancelBtn.classList.add('hidden');
}

cancelBtn.addEventListener('click', resetForm);

// Save Budget
saveBudgetBtn.addEventListener('click', () => {
    budget = parseFloat(budgetInput.value) || 0;
    localStorage.setItem('monthlyBudget', budget);
    renderApp();
});

// Month Filter Change
monthFilter.addEventListener('change', renderApp);

// Run init
init();