// data-utils.js - 数据处理工具函数
window.DataUtils = (function() {
  'use strict';
  
  // 获取年级序号用于排序
  function getGradeRank(grade) {
    const ranks = {
      '一年级': 1, '二年级': 2, '三年级': 3, '四年级': 4, '五年级': 5, '六年级': 6,
      '初一': 7, '七年级': 7,
      '初二': 8, '八年级': 8,
      '初三': 9, '九年级': 9,
      '高一': 10, '高二': 11, '高三': 12
    };
    return ranks[grade] || 99;
  }
  
  // 提取班级数字用于排序
  function getClassNumber(className) {
    if (!className) return 999;
    const match = className.match(/(\d+)/);
    return match ? parseInt(match[1]) : className.charCodeAt(0);
  }
  
  // 解析TXT统计数据
  function parseTXT(content) {
    const lines = content.split('\n');
    const data = [];
    let isHeader = true;
    
    for (let line of lines) {
      line = line.trim();
      if (!line) continue;
      
      // 跳过标题行
      if (line.includes('普测近视率') || line.includes('汇总')) continue;
      
      const parts = line.split(/\t+/);
      
      // 检查是否为表头
      if (isHeader) {
        if (parts.includes('近视率') && parts.includes('近视人数')) {
          isHeader = false;
          continue;
        }
      }
      
      if (parts.length >= 5 && !isNaN(parseInt(parts[2]))) {
        const grade = parts[0].trim();
        const className = parts[1].trim();
        const totalCount = parseInt(parts[2]);
        const myopiaCount = parseInt(parts[3]);
        const rateStr = parts[4].trim();
        const myopiaRate = parseFloat(rateStr.replace('%', ''));
        
        data.push({
          grade,
          className,
          totalCount,
          myopiaCount,
          myopiaRate,
          originalRateStr: rateStr
        });
      }
    }
    
    // 按年级和班级排序
    return data.sort((a, b) => {
      const gradeCompare = getGradeRank(a.grade) - getGradeRank(b.grade);
      if (gradeCompare !== 0) return gradeCompare;
      return getClassNumber(a.className) - getClassNumber(b.className);
    });
  }
  
  // 解析学生明细数据
  function parseExcelData(excelData) {
    try {
      const lines = excelData.split('\n').filter(line => line.trim() !== '');
      const students = [];
      
      // 从第2行开始解析（跳过表头）
      const startIndex = lines[0].includes('学校名称') || lines[0].includes('年级') ? 1 : 0;
      
      for (let i = startIndex; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        
        // 尝试多种分隔符
        let cells = line.split('\t').map(cell => cell.trim());
        if (cells.length < 10) {
          cells = line.split(',').map(cell => cell.trim());
        }
        if (cells.length < 10) {
          cells = line.split('|').filter(cell => cell.trim() !== '');
        }
        
        if (cells.length < 10) {
          console.warn(`跳过行 ${i+1}: 列数不足 (${cells.length}列)`);
          continue;
        }
        
        const student = {
          学校名称: (cells[0] || '').trim(),
          年级: (cells[1] || '').trim(),
          班级: (cells[2] || '').trim(),
          姓名: (cells[3] || '').trim(),
          性别: (cells[4] || '').trim(),
          戴镜类型: (cells[5] || '').trim(),
          裸眼右眼: parseFloat(cells[6]) || 0,
          裸眼左眼: parseFloat(cells[7]) || 0,
          球镜右: parseFloat(cells[8]) || 0,
          球镜左: parseFloat(cells[9]) || 0,
          柱镜右: parseFloat(cells[10]) || 0,
          柱镜左: parseFloat(cells[11]) || 0,
          轴位右: parseInt(cells[12]) || 0,
          轴位左: parseInt(cells[13]) || 0,
          筛查日期: (cells[14] || '').trim(),
          是否近视: (cells.length > 15 ? (cells[15] || '').trim() : '未知')
        };
        
        // 自动判断是否近视
        if (student.是否近视 === '未知' || student.是否近视 === '') {
          const 等效球镜右 = student.球镜右 + student.柱镜右 / 2;
          const 等效球镜左 = student.球镜左 + student.柱镜左 / 2;
          
          const isMyopic = 
            (student.裸眼右眼 < 5.0 && 等效球镜右 <= -0.5) ||
            (student.裸眼左眼 < 5.0 && 等效球镜左 <= -0.5) ||
            (student.戴镜类型 === '角膜塑形镜');
          
          student.是否近视 = isMyopic ? '近视' : '正常';
        }
        
        students.push(student);
      }
      
      // 按年级和班级分组
      const groupedData = {};
      students.forEach(student => {
        const grade = student.年级.replace(/[^\u4e00-\u9fa5\d]/g, '');
        const className = student.班级.replace(/[^\u4e00-\u9fa5\d]/g, '');
        
        const key = `${grade}-${className}`;
        if (!groupedData[key]) {
          groupedData[key] = {
            grade: grade,
            className: className,
            students: []
          };
        }
        groupedData[key].students.push(student);
      });
      
      // 转换为数组并排序
      const result = Object.values(groupedData).sort((a, b) => {
        const gradeCompare = getGradeRank(a.grade) - getGradeRank(b.grade);
        if (gradeCompare !== 0) return gradeCompare;
        return getClassNumber(a.className) - getClassNumber(b.className);
      });
      
      return result;
    } catch (error) {
      console.error('解析Excel数据失败:', error);
      return [];
    }
  }
  
  // 计算年级统计
  function calculateGradeStats(data) {
    const map = new Map();
    
    data.forEach(d => {
      const current = map.get(d.grade) || { total: 0, myopia: 0 };
      current.total += d.totalCount;
      current.myopia += d.myopiaCount;
      map.set(d.grade, current);
    });
    
    return Array.from(map.entries()).map(([grade, stats]) => ({
      grade,
      totalCount: stats.total,
      myopiaCount: stats.myopia,
      myopiaRate: (stats.myopia / stats.total) * 100
    })).sort((a, b) => getGradeRank(a.grade) - getGradeRank(b.grade));
  }
  
  // 获取下一个年级
  function getNextGrade(grade) {
    const gradeMap = {
      '一年级': '二年级', '二年级': '三年级', '三年级': '四年级',
      '四年级': '五年级', '五年级': '六年级',
      '初一': '初二', '七年级': '八年级',
      '初二': '初三', '八年级': '九年级',
      '高一': '高二', '高二': '高三'
    };
    return gradeMap[grade] || null;
  }
  
  // 分析学生群体追踪数据
  function analyzeCohorts(data2024, data2025) {
    const results = [];
    
    data2024.forEach(d24 => {
      const targetGrade = getNextGrade(d24.grade);
      if (!targetGrade) return;
      
      const match = data2025.find(d25 => 
        d25.grade === targetGrade && d25.className === d24.className
      );
      
      if (match) {
        results.push({
          grade2024: d24.grade,
          grade2025: match.grade,
          className: d24.className,
          rate2024: d24.myopiaRate,
          rate2025: match.myopiaRate,
          delta: match.myopiaRate - d24.myopiaRate
        });
      }
    });
    
    return results;
  }
  
  // 暴露公共API
  return {
    getGradeRank: getGradeRank,
    getClassNumber: getClassNumber,
    parseTXT: parseTXT,
    parseExcelData: parseExcelData,
    calculateGradeStats: calculateGradeStats,
    analyzeCohorts: analyzeCohorts,
    getNextGrade: getNextGrade
  };
})();