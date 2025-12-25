// ui-components.js - React UI组件
window.UIComponents = (function() {
  'use strict';
  
  // 确保React可用
  if (!window.React || !window.ReactDOM) {
    console.error('React或ReactDOM未加载');
    return null;
  }
  
  const { useState, useRef, useEffect } = window.React;
  
  // 简单的图标组件
  const createIcon = (icon, color = 'blue-500') => {
    const icons = {
      upload: '📤',
      file: '📄',
      printer: '🖨️',
      alert: '⚠️',
      users: '👥',
      eye: '👁️',
      chart: '📊',
      table: '📋',
      logout: '🚪'
    };
    
    return window.React.createElement('span', {
      className: `text-${color}`
    }, icons[icon] || '📄');
  };
  
  // 图表组件
  const ChartComponent = {
    // 年级近视率柱状图
    GradeMyopiaChart: function({ stats }) {
      const chartRef = useRef(null);
      
      useEffect(() => {
        if (!stats || !stats.length || !chartRef.current || !window.Chart) return;
        
        const ctx = chartRef.current.getContext('2d');
        const grades = stats.map(s => s.grade);
        const rates = stats.map(s => s.myopiaRate);
        
        new window.Chart(ctx, {
          type: 'bar',
          data: {
            labels: grades,
            datasets: [{
              label: '近视率 (%)',
              data: rates,
              backgroundColor: 'rgba(59, 130, 246, 0.7)',
              borderColor: 'rgba(59, 130, 246, 1)',
              borderWidth: 1
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: { beginAtZero: true, max: 100 }
            }
          }
        });
      }, [stats]);
      
      return window.React.createElement('div', { className: "chart-container" },
        window.React.createElement('canvas', { ref: chartRef })
      );
    },
    
    // 班级近视率柱状图
    ClassMyopiaChart: function({ data, grade, year }) {
      const chartRef = useRef(null);
      
      useEffect(() => {
        if (!data || !data.length || !chartRef.current || !window.Chart) return;
        
        const ctx = chartRef.current.getContext('2d');
        const classNames = data.map(c => c.className);
        const rates = data.map(c => c.myopiaRate);
        
        new window.Chart(ctx, {
          type: 'bar',
          data: {
            labels: classNames,
            datasets: [{
              label: '近视率 (%)',
              data: rates,
              backgroundColor: 'rgba(239, 68, 68, 0.7)',
              borderColor: 'rgba(239, 68, 68, 1)',
              borderWidth: 1
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: { beginAtZero: true, max: 100 }
            }
          }
        });
      }, [data, grade, year]);
      
      return window.React.createElement('div', { className: "chart-container" },
        window.React.createElement('canvas', { ref: chartRef })
      );
    }
  };
  
  // 页面组件
  const PageComponents = {
    // 封面页
    CoverPage: function({ schoolName, year, month }) {
      return window.React.createElement('div', {
        className: "w-full min-h-[1123px] bg-white flex flex-col items-center justify-between py-40 px-20 break-after-page print:break-after-page mb-8 shadow-md print:shadow-none mx-auto max-w-[794px] print-container"
      },
        window.React.createElement('div', { className: "text-center space-y-8 mt-20" },
          window.React.createElement('h1', { className: "text-4xl font-bold font-serif tracking-wider text-black" }, schoolName),
          window.React.createElement('h2', { className: "text-4xl font-bold font-serif tracking-wider text-black" }, "视觉健康筛查建档报告")
        ),
        window.React.createElement('div', { className: "text-xl font-serif font-medium mb-20" },
          `报告日期：${year} 年 ${month} 月`
        )
      );
    },
    
    // 数据概览页
    DataOverviewPage: function({ data2024, data2025, studentGroups }) {
      // 简化的概览组件
      const totalStudents2025 = data2025.reduce((sum, d) => sum + d.totalCount, 0);
      const totalMyopia2025 = data2025.reduce((sum, d) => sum + d.myopiaCount, 0);
      const myopiaRate2025 = (totalMyopia2025 / totalStudents2025 * 100).toFixed(2);
      
      return window.React.createElement('div', {
        className: "w-full bg-white px-12 py-12 mb-8 shadow-md print:shadow-none mx-auto max-w-[794px] print-container"
      },
        window.React.createElement('h2', { className: "text-2xl font-bold mb-6" }, "数据概览"),
        window.React.createElement('div', { className: "grid grid-cols-2 gap-4 mb-6" },
          window.React.createElement('div', { className: "bg-blue-50 p-4 rounded-lg" },
            window.React.createElement('h3', { className: "font-bold mb-2" }, "2025年筛查统计"),
            window.React.createElement('p', null, `总学生数: ${totalStudents2025}`),
            window.React.createElement('p', null, `近视人数: ${totalMyopia2025}`),
            window.React.createElement('p', null, `近视率: ${myopiaRate2025}%`)
          )
        )
      );
    }
  };
  
  // 暴露公共API
  return {
    createIcon: createIcon,
    ChartComponent: ChartComponent,
    PageComponents: PageComponents
  };
})();