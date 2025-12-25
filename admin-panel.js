// admin-panel.js - 管理后台
window.AdminPanel = (function() {
  'use strict';
  
  // 渲染管理后台
  function render() {
    const currentUser = window.AuthSystem ? window.AuthSystem.getCurrentUser() : null;
    if (!currentUser || currentUser.type !== 'admin') {
      return null;
    }
    
    const users = window.AuthSystem.getAllUsers() || {};
    
    // 创建管理界面HTML
    const adminHTML = `
      <div class="container mx-auto py-8">
        <div class="flex justify-between items-center mb-8">
          <h1 class="text-3xl font-bold">用户管理后台</h1>
          <div>
            <span class="mr-4">欢迎，${currentUser.name}</span>
            <button onclick="window.AuthSystem.logout(); window.location.reload()" 
                    class="bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded">
              退出登录
            </button>
          </div>
        </div>
        
        <div class="bg-white text-gray-800 rounded-lg shadow-lg p-6 mb-8">
          <h2 class="text-xl font-bold mb-4">用户列表</h2>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr class="bg-gray-100">
                  <th class="p-3 text-left">用户名</th>
                  <th class="p-3 text-left">姓名</th>
                  <th class="p-3 text-left">用户类型</th>
                  <th class="p-3 text-left">创建时间</th>
                  <th class="p-3 text-left">操作</th>
                </tr>
              </thead>
              <tbody id="user-list">
                ${Object.entries(users).map(([username, user]) => `
                  <tr class="border-b hover:bg-gray-50">
                    <td class="p-3">${username}</td>
                    <td class="p-3">${user.name}</td>
                    <td class="p-3">
                      <span class="px-2 py-1 rounded ${user.type === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}">
                        ${user.type === 'admin' ? '管理员' : '普通用户'}
                      </span>
                    </td>
                    <td class="p-3">${user.created}</td>
                    <td class="p-3">
                      ${user.canDelete ? 
                        `<button onclick="deleteUser('${username}')" class="bg-red-100 text-red-700 px-3 py-1 rounded hover:bg-red-200">删除</button>` : 
                        `<span class="text-gray-500">不可删除</span>`
                      }
                      <button onclick="resetUserPassword('${username}')" class="ml-2 bg-yellow-100 text-yellow-700 px-3 py-1 rounded hover:bg-yellow-200">重置密码</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
        
        <div class="bg-white text-gray-800 rounded-lg shadow-lg p-6">
          <h2 class="text-xl font-bold mb-4">添加新用户</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block mb-2">用户名</label>
              <input type="text" id="new-username" class="w-full border rounded p-2" placeholder="请输入用户名">
            </div>
            <div>
              <label class="block mb-2">姓名</label>
              <input type="text" id="new-name" class="w-full border rounded p-2" placeholder="请输入姓名">
            </div>
            <div>
              <label class="block mb-2">密码</label>
              <input type="password" id="new-password" class="w-full border rounded p-2" placeholder="请输入密码">
            </div>
            <div>
              <label class="block mb-2">用户类型</label>
              <select id="new-type" class="w-full border rounded p-2">
                <option value="user">普通用户</option>
                <option value="admin">管理员</option>
              </select>
            </div>
          </div>
          <button onclick="addNewUser()" class="mt-4 bg-green-600 hover:bg-green-700 text-white py-2 px-6 rounded">添加用户</button>
        </div>
      </div>
    `;
    
    const container = document.getElementById('admin-container');
    if (container) {
      container.innerHTML = adminHTML;
    }
  }
  
  // 添加新用户
  function addNewUser() {
    const username = document.getElementById('new-username')?.value.trim();
    const name = document.getElementById('new-name')?.value.trim();
    const password = document.getElementById('new-password')?.value;
    const type = document.getElementById('new-type')?.value;
    
    if (!username || !name || !password) {
      alert('请填写所有字段');
      return;
    }
    
    if (window.AuthSystem) {
      const result = window.AuthSystem.addUser(username, {
        password: password,
        type: type,
        name: name,
        email: `${username}@example.com`
      });
      
      if (result.success) {
        alert('用户添加成功！');
        document.getElementById('new-username').value = '';
        document.getElementById('new-name').value = '';
        document.getElementById('new-password').value = '';
        render();
      } else {
        alert('添加失败: ' + result.message);
      }
    }
  }
  
  // 删除用户
  function deleteUser(username) {
    if (!confirm(`确定要删除用户 "${username}" 吗？`)) return;
    
    if (window.AuthSystem) {
      const result = window.AuthSystem.deleteUser(username);
      if (result.success) {
        alert('用户已删除');
        render();
      } else {
        alert('删除失败: ' + result.message);
      }
    }
  }
  
  // 重置用户密码
  function resetUserPassword(username) {
    const newPassword = prompt(`为 ${username} 设置新密码（至少6位）：`);
    if (newPassword && newPassword.length >= 6) {
      if (window.AuthSystem) {
        const result = window.AuthSystem.resetPassword(username, newPassword);
        if (result.success) {
          alert('密码已重置');
        } else {
          alert('重置失败: ' + result.message);
        }
      }
    } else if (newPassword) {
      alert('密码至少6位');
    }
  }
  
  // 暴露全局函数
  window.addNewUser = addNewUser;
  window.deleteUser = deleteUser;
  window.resetUserPassword = resetUserPassword;
  
  // 暴露公共API
  return {
    render: render,
    addNewUser: addNewUser,
    deleteUser: deleteUser,
    resetUserPassword: resetUserPassword
  };
})();