// protection-system.js - 页面保护系统
window.ProtectionSystem = (function() {
  'use strict';
  
  let protectionEnabled = false;
  let overlayElement = null;
  
  // 启用页面保护
  function enableProtection() {
    if (protectionEnabled) return;
    protectionEnabled = true;
    
    // 添加保护类
    document.body.classList.add('protected');
    
    // 添加事件监听器
    addEventListeners();
    
    // 添加透明覆盖层
    addProtectionOverlay();
    
    // 防止页面被保存
    preventSave();
    
    // 定期刷新保护
    setInterval(refreshProtection, 1000);
    
    console.log('页面保护已启用');
  }
  
  // 禁用页面保护
  function disableProtection() {
    if (!protectionEnabled) return;
    protectionEnabled = false;
    
    // 移除保护类
    document.body.classList.remove('protected');
    
    // 移除事件监听器
    removeEventListeners();
    
    // 移除覆盖层
    removeProtectionOverlay();
    
    console.log('页面保护已禁用');
  }
  
  // 添加事件监听器
  function addEventListeners() {
    document.addEventListener('contextmenu', preventContextMenu, true);
    document.addEventListener('keydown', preventShortcuts, true);
    document.addEventListener('dragstart', preventDrag, true);
    document.addEventListener('selectstart', preventSelection, true);
    document.addEventListener('copy', preventCopy, true);
    document.addEventListener('cut', preventCopy, true);
    document.addEventListener('paste', preventPaste, true);
  }
  
  // 移除事件监听器
  function removeEventListeners() {
    document.removeEventListener('contextmenu', preventContextMenu, true);
    document.removeEventListener('keydown', preventShortcuts, true);
    document.removeEventListener('dragstart', preventDrag, true);
    document.removeEventListener('selectstart', preventSelection, true);
    document.removeEventListener('copy', preventCopy, true);
    document.removeEventListener('cut', preventCopy, true);
    document.removeEventListener('paste', preventPaste, true);
  }
  
  // 防止右键菜单
  function preventContextMenu(e) {
    e.preventDefault();
    e.stopPropagation();
    return false;
  }
  
  // 防止快捷键
  function preventShortcuts(e) {
    // 禁用保存相关快捷键
    if ((e.ctrlKey && e.key === 's') || (e.ctrlKey && e.shiftKey && e.key === 'S')) {
      e.preventDefault();
      e.stopPropagation();
      alert('网页已受保护，禁止保存！');
      return false;
    }
    
    // 禁用开发者工具
    if ((e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J' || e.key === 'C')) || 
        (e.key === 'F12')) {
      e.preventDefault();
      e.stopPropagation();
      // 不显示提示，直接阻止
      return false;
    }
    
    // 禁用新窗口
    if (e.ctrlKey && e.key === 'n') {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    
    // 禁用查看源代码
    if (e.ctrlKey && e.key === 'u') {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    
    return true;
  }
  
  // 防止拖拽
  function preventDrag(e) {
    if (e.target.tagName === 'IMG' || e.target.tagName === 'CANVAS' || 
        e.target.tagName === 'A' || e.target.tagName === 'DIV') {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    return true;
  }
  
  // 防止文本选择
  function preventSelection(e) {
    if (protectionEnabled) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    return true;
  }
  
  // 防止复制
  function preventCopy(e) {
    if (protectionEnabled) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    return true;
  }
  
  // 防止粘贴
  function preventPaste(e) {
    if (protectionEnabled) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    return true;
  }
  
  // 添加保护覆盖层
  function addProtectionOverlay() {
    overlayElement = document.createElement('div');
    overlayElement.className = 'overlay-protection';
    overlayElement.id = 'protection-overlay';
    document.body.appendChild(overlayElement);
  }
  
  // 移除保护覆盖层
  function removeProtectionOverlay() {
    if (overlayElement && overlayElement.parentNode) {
      overlayElement.parentNode.removeChild(overlayElement);
      overlayElement = null;
    }
  }
  
  // 防止页面被保存
  function preventSave() {
    window.addEventListener('beforeunload', function(e) {
      if (protectionEnabled) {
        e.preventDefault();
        e.returnValue = '网页内容受保护，无法保存。';
      }
    });
  }
  
  // 刷新保护
  function refreshProtection() {
    if (!protectionEnabled) return;
    
    // 防止iframe嵌入
    if (window !== window.top) {
      window.top.location = window.location;
    }
    
    // 检查覆盖层是否还在
    if (!overlayElement || !document.body.contains(overlayElement)) {
      addProtectionOverlay();
    }
  }
  
  // 暴露公共API
  return {
    enableProtection: enableProtection,
    disableProtection: disableProtection,
    isEnabled: function() { return protectionEnabled; }
  };
})();