// core-logic.js - 更新版本
window.CoreLogic = (function() {
    'use strict';
    
    // 初始化React应用
    function initializeAnalyticsApp() {
        if (window.AnalyticsAppFull) {
            window.AnalyticsAppFull.initializeAnalyticsApp();
        } else {
            console.error('完整数据分析系统未加载');
            alert('系统加载错误，请刷新页面');
        }
    }
    
    // 暴露公共API
    return {
        initializeAnalyticsApp: initializeAnalyticsApp
    };
})();