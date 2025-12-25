// analytics-app-full.js - 完整的数据分析系统
window.AnalyticsAppFull = (function() {
    'use strict';
    
    // 确保React可用
    if (!window.React || !window.ReactDOM) {
        console.error('React未加载');
        return null;
    }
    
    const { useState, useRef, useEffect } = window.React;
    
    // ==================== 工具函数 ====================
    const getGradeRank = (grade) => {
        const ranks = {
            '一年级': 1, '二年级': 2, '三年级': 3, '四年级': 4, '五年级': 5, '六年级': 6,
            '初一': 7, '七年级': 7,
            '初二': 8, '八年级': 8,
            '初三': 9, '九年级': 9,
            '高一': 10, '高二': 11, '高三': 12
        };
        return ranks[grade] || 99;
    };
    
    const getClassNumber = (className) => {
        if (!className) return 999;
        const match = className.match(/(\d+)/);
        return match ? parseInt(match[1]) : className.charCodeAt(0);
    };
    
    const parseTXT = (content) => {
        const lines = content.split('\n');
        const data = [];
        let isHeader = true;
        
        for (let line of lines) {
            line = line.trim();
            if (!line) continue;
            
            if (line.includes('普测近视率') || line.includes('汇总')) continue;
            
            const parts = line.split(/\t+/);
            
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
        return data;
    };
    
    const parseExcelData = (excelData) => {
        try {
            const lines = excelData.split('\n').filter(line => line.trim() !== '');
            const students = [];
            
            const startIndex = lines[0].includes('学校名称') || lines[0].includes('年级') ? 1 : 0;
            
            for (let i = startIndex; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line) continue;
                
                let cells = line.split('\t').map(cell => cell.trim());
                if (cells.length < 10) {
                    cells = line.split(',').map(cell => cell.trim());
                }
                if (cells.length < 10) {
                    cells = line.split('|').filter(cell => cell.trim() !== '');
                }
                
                if (cells.length < 10) continue;
                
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
    };
    
    const calculateGradeStats = (data) => {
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
    };
    
    const getNextGrade = (grade) => {
        if (grade === '高一') return '高二';
        if (grade === '高二') return '高三';
        if (grade === '一年级') return '二年级';
        if (grade === '二年级') return '三年级';
        if (grade === '三年级') return '四年级';
        if (grade === '四年级') return '五年级';
        if (grade === '五年级') return '六年级';
        if (grade === '初一' || grade === '七年级') return '初二';
        if (grade === '初二' || grade === '八年级') return '初三';
        return null;
    };
    
    const analyzeCohorts = (data2024, data2025) => {
        const results = [];
        
        data2024.forEach(d24 => {
            const targetGrade = getNextGrade(d24.grade);
            if (!targetGrade) return;
            
            const match = data2025.find(d25 => d25.grade === targetGrade && d25.className === d24.className);
            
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
    };
	
	// 在 analytics-app-full.js 中的适当位置添加以下组件

// ==================== 补充缺失的图表组件 ====================

// 单个年级的学生群体追踪对比图
const CohortGradeChart = ({ grade2025, cohortData }) => {
    const chartRef = useRef(null);
    const chartInstance = useRef(null);
    
    useEffect(() => {
        if (!cohortData || cohortData.length === 0 || !chartRef.current) return;
        
        if (chartInstance.current) {
            chartInstance.current.destroy();
        }
        
        const ctx = chartRef.current.getContext('2d');
        const sortedCohortData = [...cohortData].sort((a, b) => 
            getClassNumber(a.className) - getClassNumber(b.className)
        );
        
        const classNames = sortedCohortData.map(c => c.className);
        const rates2024 = sortedCohortData.map(c => c.rate2024);
        const rates2025 = sortedCohortData.map(c => c.rate2025);
        const grade2024 = sortedCohortData[0]?.grade2024 || '';
        
        chartInstance.current = new window.Chart(ctx, {
            type: 'bar',
            data: {
                labels: classNames,
                datasets: [
                    {
                        label: `${grade2024} 2024年`,
                        data: rates2024,
                        backgroundColor: 'rgba(59, 130, 246, 0.7)',
                        borderColor: 'rgba(59, 130, 246, 1)',
                        borderWidth: 1
                    },
                    {
                        label: `${grade2025} 2025年`,
                        data: rates2025,
                        backgroundColor: 'rgba(239, 68, 68, 0.7)',
                        borderColor: 'rgba(239, 68, 68, 1)',
                        borderWidth: 1
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: `${grade2025}学生群体近视率追踪对比 (${grade2024} 2024年 vs ${grade2025} 2025年)`,
                        font: { size: 14 }
                    },
                    legend: { position: 'top' },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        callbacks: {
                            label: function(context) {
                                const className = classNames[context.dataIndex];
                                const cohort = sortedCohortData.find(c => c.className === className);
                                const year = context.dataset.label.includes('2024') ? '2024' : '2025';
                                const rate = context.parsed.y;
                                const deltaText = cohort && year === '2025' ? 
                                    `，变化: ${cohort.delta > 0 ? '+' : ''}${cohort.delta.toFixed(2)}%` : '';
                                return `${className} ${year}年: ${rate.toFixed(2)}%${deltaText}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        title: { display: true, text: '近视率 (%)' }
                    },
                    x: {
                        title: { display: true, text: '班级' }
                    }
                }
            }
        });
        
        return () => {
            if (chartInstance.current) {
                chartInstance.current.destroy();
            }
        };
    }, [grade2025, cohortData]);
    
    return window.React.createElement('div', { className: "chart-container" },
        window.React.createElement('canvas', { ref: chartRef })
    );
};

// 年级对比图（同一年级对比）
const ComparisonChart = ({ data2024, data2025 }) => {
    const chartRef = useRef(null);
    const chartInstance = useRef(null);
    
    useEffect(() => {
        if (!data2024 || !data2025 || data2024.length === 0 || data2025.length === 0 || !chartRef.current) return;
        
        if (chartInstance.current) {
            chartInstance.current.destroy();
        }
        
        const ctx = chartRef.current.getContext('2d');
        const stats2024 = calculateGradeStats(data2024);
        const stats2025 = calculateGradeStats(data2025);
        const commonGrades = stats2025.filter(s25 => 
            stats2024.some(s24 => s24.grade === s25.grade)
        ).map(s => s.grade);
        
        const rates2024 = commonGrades.map(grade => {
            const stat = stats2024.find(s => s.grade === grade);
            return stat ? stat.myopiaRate : 0;
        });
        
        const rates2025 = commonGrades.map(grade => {
            const stat = stats2025.find(s => s.grade === grade);
            return stat ? stat.myopiaRate : 0;
        });
        
        chartInstance.current = new window.Chart(ctx, {
            type: 'line',
            data: {
                labels: commonGrades,
                datasets: [
                    {
                        label: '2024年',
                        data: rates2024,
                        borderColor: 'rgba(59, 130, 246, 1)',
                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                        tension: 0.1,
                        fill: false
                    },
                    {
                        label: '2025年',
                        data: rates2025,
                        borderColor: 'rgba(239, 68, 68, 1)',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        tension: 0.1,
                        fill: false
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top' },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `${context.dataset.label}: ${context.parsed.y.toFixed(2)}%`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        title: { display: true, text: '近视率 (%)' }
                    },
                    x: {
                        title: { display: true, text: '年级' }
                    }
                }
            }
        });
        
        return () => {
            if (chartInstance.current) {
                chartInstance.current.destroy();
            }
        };
    }, [data2024, data2025]);
    
    return window.React.createElement('div', { className: "chart-container" },
        window.React.createElement('canvas', { ref: chartRef })
    );
};

// ==================== 数据分析与可视化部分 ====================
const VisualizationSection = ({ studentGroups, data2024, data2025 }) => {
    const stats2025 = calculateGradeStats(data2025 || []);
    const cohorts = analyzeCohorts(data2024 || [], data2025 || []);
    
    // 按2025年级分组
    const cohortsByGrade2025 = {};
    cohorts.forEach(cohort => {
        if (!cohortsByGrade2025[cohort.grade2025]) {
            cohortsByGrade2025[cohort.grade2025] = [];
        }
        cohortsByGrade2025[cohort.grade2025].push(cohort);
    });
    
    // 按年级排序
    const sortedGrades2025 = Object.keys(cohortsByGrade2025).sort((a, b) => 
        getGradeRank(a) - getGradeRank(b)
    );
    
    // 找出最高和最低近视率的班级
    let maxRate = 0, maxClass = '', maxGrade = '';
    let minRate = 100, minClass = '', minGrade = '';
    
    if (data2025 && data2025.length > 0) {
        data2025.forEach(item => {
            if (item.myopiaRate > maxRate) {
                maxRate = item.myopiaRate;
                maxClass = item.className;
                maxGrade = item.grade;
            }
            if (item.myopiaRate < minRate) {
                minRate = item.myopiaRate;
                minClass = item.className;
                minGrade = item.grade;
            }
        });
    }
    
    // 计算年级统计数据表
    const gradeStatsTable = stats2025.map((stat, idx) =>
        window.React.createElement('tr', { key: idx, className: idx % 2 === 0 ? 'bg-white' : 'bg-gray-50' },
            window.React.createElement('td', { className: "border border-gray-300 p-2 font-medium" }, stat.grade),
            window.React.createElement('td', { className: "border border-gray-300 p-2 text-center" }, stat.totalCount),
            window.React.createElement('td', { className: "border border-gray-300 p-2 text-center" }, stat.myopiaCount),
            window.React.createElement('td', { 
                className: `border border-gray-300 p-2 text-center font-bold` 
            }, `${stat.myopiaRate.toFixed(2)}%`)
        )
    );
    
    return window.React.createElement('div', {
        className: "w-full bg-white px-8 py-8 mb-8 shadow-md print:shadow-none mx-auto max-w-[794px] print-container text-justify leading-relaxed text-gray-800 print:break-after-page"
    },
        window.React.createElement('h2', { className: "text-2xl font-bold mb-6 text-center" }, "数据分析与可视化"),
        window.React.createElement('div', { className: "space-y-8" },
            // 第一部分：2025年下半年各年级近视率柱状图
            window.React.createElement('div', { className: "no-break" },
                window.React.createElement('h3', { className: "text-xl font-bold mb-4 flex items-center" },
                    window.React.createElement(BarChartIcon),
                    window.React.createElement('span', { className: "ml-2" }, "2025年下半年各年级近视率对比")
                ),
                window.React.createElement('p', { className: "mb-4 text-gray-700" }, 
                    "下图展示了2025年下半年各年级的整体近视率情况。"
                ),
                window.React.createElement(GradeMyopiaChart, { stats2025: stats2025 }),
                window.React.createElement('div', { className: "mt-6" },
                    window.React.createElement('h4', { className: "font-bold mb-2" }, "各年级近视率统计表"),
                    window.React.createElement('div', { className: "overflow-x-auto" },
                        window.React.createElement('table', { className: "w-full border-collapse border border-gray-300 text-sm" },
                            window.React.createElement('thead', null,
                                window.React.createElement('tr', { className: "bg-gray-100" },
                                    window.React.createElement('th', { className: "border border-gray-300 p-2" }, "年级"),
                                    window.React.createElement('th', { className: "border border-gray-300 p-2" }, "学生总数"),
                                    window.React.createElement('th', { className: "border border-gray-300 p-2" }, "近视人数"),
                                    window.React.createElement('th', { className: "border border-gray-300 p-2" }, "近视率(%)")
                                )
                            ),
                            window.React.createElement('tbody', null, gradeStatsTable)
                        )
                    )
                )
            ),
            
            // 第二部分：各年级学生群体追踪对比
            sortedGrades2025.length > 0 && window.React.createElement('div', { className: "no-break mt-8" },
                window.React.createElement('h3', { className: "text-xl font-bold mb-4 flex items-center" },
                    window.React.createElement(TableIcon),
                    window.React.createElement('span', { className: "ml-2" }, "各年级学生群体近视率追踪对比 (2024 vs 2025)")
                ),
                window.React.createElement('p', { className: "mb-4 text-gray-700" }, 
                    "以下展示了同一批学生在2024年和2025年的近视率对比情况（排除新入学年级）。每个年级一个图表，分别展示各班在两个年度的近视率变化。"
                ),
                sortedGrades2025.map((grade2025) => {
                    const cohortData = cohortsByGrade2025[grade2025];
                    return window.React.createElement('div', { key: grade2025, className: "mb-8 no-break" },
                        window.React.createElement(CohortGradeChart, { grade2025: grade2025, cohortData: cohortData })
                    );
                }),
                window.React.createElement('div', { className: "mt-6 grid grid-cols-1 md:grid-cols-2 gap-4" },
                    window.React.createElement('div', { className: "bg-red-50 p-4 rounded-lg border border-red-200" },
                        window.React.createElement('h4', { className: "font-bold mb-2 text-red-700" }, "班级近视率最高"),
                        window.React.createElement('p', { className: "text-lg font-bold text-red-600" }, `${maxGrade}${maxClass}: ${maxRate.toFixed(2)}%`),
                        window.React.createElement('p', { className: "text-sm text-gray-600 mt-1" }, "需要重点关注和干预")
                    ),
                    window.React.createElement('div', { className: "bg-green-50 p-4 rounded-lg border border-green-200" },
                        window.React.createElement('h4', { className: "font-bold mb-2 text-green-700" }, "班级近视率最低"),
                        window.React.createElement('p', { className: "text-lg font-bold text-green-600" }, `${minGrade}${minClass}: ${minRate.toFixed(2)}%`),
                        window.React.createElement('p', { className: "text-sm text-gray-600 mt-1" }, "防控工作效果良好，可作为优秀案例推广")
                    )
                )
            ),
            
            // 第三部分：年级对比图（同一年级对比）
            data2024 && data2024.length > 0 && window.React.createElement('div', { className: "no-break mt-8" },
                window.React.createElement('h3', { className: "text-xl font-bold mb-4 flex items-center" },
                    window.React.createElement(EyeIcon),
                    window.React.createElement('span', { className: "ml-2" }, "同一年级近视率年度对比 (2024 vs 2025)")
                ),
                window.React.createElement('p', { className: "mb-4 text-gray-700" }, 
                    "下图对比了2024年和2025年相同年级（非学生群体追踪）的近视率变化，反映了不同年级的近视率变化趋势。"
                ),
                window.React.createElement(ComparisonChart, { data2024: data2024, data2025: data2025 })
            )
        )
    );
};

// ==================== 补充 HistoricalComparison 中的完整建议内容 ====================
// 修改 HistoricalComparison 组件，添加完整的建议部分
const HistoricalComparisonFull = ({ data2024, data2025 }) => {
    const stats2024 = calculateGradeStats(data2024);
    const stats2025 = calculateGradeStats(data2025);
    
    // 检查是否有小学年级
    const elementaryGrades = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'];
    const hasElementary = data2025.some(d => elementaryGrades.includes(d.grade));
    
    // 年级同比数据
    const comparison = stats2025.map(s25 => {
        const s24 = stats2024.find(s => s.grade === s25.grade);
        return {
            grade: s25.grade,
            rate2024: s24 ? s24.myopiaRate : null,
            rate2025: s25.myopiaRate,
            delta: s24 ? s25.myopiaRate - s24.myopiaRate : null
        };
    }).sort((a, b) => getGradeRank(a.grade) - getGradeRank(b.grade));
    
    const comparisonRows = comparison.map((row, idx) =>
        window.React.createElement('tr', { key: idx },
            window.React.createElement('td', { className: "border border-black p-2" }, `本期${row.grade}`),
            window.React.createElement('td', { className: "border border-black p-2" }, "近视率"),
            window.React.createElement('td', { className: "border border-black p-2" }, row.rate2024 !== null ? `${row.rate2024.toFixed(2)}%` : '-'),
            window.React.createElement('td', { className: "border border-black p-2" }, `${row.rate2025.toFixed(2)}%`),
            window.React.createElement('td', { className: "border border-black p-2" },
                row.delta !== null ? `${row.delta > 0 ? '+' : ''}${row.delta.toFixed(2)}%` : '-'
            )
        )
    );
    
    return window.React.createElement('div', {
        className: "w-full bg-white px-12 py-12 mb-8 shadow-md print:shadow-none mx-auto max-w-[794px] print-container text-justify leading-relaxed text-gray-800 print:break-after-page"
    },
        window.React.createElement('h2', { className: "text-2xl font-bold mb-4" }, "三、去年同期相同学段的级部同比"),
        window.React.createElement('table', { className: "w-full border-collapse border border-black mb-6 text-center" },
            window.React.createElement('thead', null,
                window.React.createElement('tr', { className: "bg-gray-100" },
                    window.React.createElement('th', { className: "border border-black p-2" }, "级部"),
                    window.React.createElement('th', { className: "border border-black p-2" }, "指标"),
                    window.React.createElement('th', { className: "border border-black p-2" }, "2024 年下半年"),
                    window.React.createElement('th', { className: "border border-black p-2" }, "2025 年下半年*"),
                    window.React.createElement('th', { className: "border border-black p-2" }, "±%")
                )
            ),
            window.React.createElement('tbody', null, comparisonRows)
        ),
        window.React.createElement('p', { className: "text-xs text-gray-500 mb-4" }, "*注：表头日期根据实际数据对应。"),
        window.React.createElement('p', { className: "mb-4 text-lg indent-8" }, 
            "去年同期同学段对比，能反映学校每个级部的近视管理状态，助力学校找出造成学校近视率同比变化的原因。"
        ),
        window.React.createElement('p', { className: "mb-8 text-lg indent-8" }, 
            `从级部同学段同比情况看，近视率上升的有${
                comparison.filter(c => c.delta !== null && c.delta > 0).map(c => `${c.grade} (+${c.delta?.toFixed(2)}%)`).join('、') || '无'
            }；下降的有${
                comparison.filter(c => c.delta !== null && c.delta < 0).map(c => `${c.grade} (${c.delta?.toFixed(2)}%)`).join('、') || '无'
            }。`
        ),

        window.React.createElement('h2', { className: "text-2xl font-bold mb-4" }, "四、视觉健康筛查问题及干预建议"),
        
        window.React.createElement('h3', { className: "text-xl font-bold mb-2" }, "（一）加强三级科普教育，近视防控刻不容缓"),
        hasElementary && window.React.createElement('p', { className: "mb-4 text-lg indent-8" },
            "临床大数据分析，目前幼儿园儿童远视储备值与年龄已经不匹配，一年级远视储备值消耗严重，二年级、三年级是近视发展最快的阶段，四年级出现近视速度过快。小学低年级无疑是近视预防的关键时期。"
        ),
        window.React.createElement('p', { className: "mb-4 text-lg indent-8" },
            "要通过家校联动，构建老师、家长、学生三级科普教育体系，全面开展三级科普教育，提高老师、家长、学生近视防控思想意识。同时，结合班级与学校组织的爱眼护眼评选活动，如'爱眼护眼小明星''爱眼护眼明星家庭'等，充分调动学生积极性。学校与医疗机构组织爱眼护眼研学活动，提升家长、学生近视防控意识，将'要我做'转变为'我要做'。"
        ),

        window.React.createElement('h3', { className: "text-xl font-bold mb-2" }, "（二）未近视的孩子重点做好储备值的保护"),
        window.React.createElement('p', { className: "mb-4 text-lg indent-8" },
            "未近视学生是视觉质量保护的重点群体。为其建立视觉健康档案后，定期进行复查，密切监测远视储备值的变化。一旦发现远视储备值消耗过快，应及时采取科学干预措施。适度增加户外活动时长，确保每天户外活动时间不少于 2 小时；优化用眼环境，保证教室采光充足、照明适宜，课桌椅高度与学生身高匹配，每 2 周调整一次座位，兼顾前后、左右，且座位随学生调换。培养良好用眼习惯，如保持正确读写姿势、控制用眼一尺距离、保持间断性用眼，全方位守护未近视学生的视觉质量健康。"
        ),

        window.React.createElement('h3', { className: "text-xl font-bold mb-2" }, "（三）提高已近视学生的科学防控意识，近视不再升级"),
        window.React.createElement('p', { className: "mb-4 text-lg indent-8" },
            "秉持早检查、早发现、早干预原则，针对已近视学生，及时进行近视预测与精准诊断，并依据个体情况制定科学有效的防控方案。对于近视度数较低且进展缓慢的学生，可优先选择佩戴功能性近视防控眼镜，并定期复查视力、屈光度、眼轴、曲率、调节，适时调整镜片参数。对于近视度数增长较快的学生，在专业眼视光医生指导下，可考虑采用角膜塑形镜等特殊矫正手段，同时配合视觉功能训练，有效延缓近视度数加深，降低高度近视并发症的发生风险。"
        ),

        window.React.createElement('h3', { className: "text-xl font-bold mb-2" }, "（四）合理膳食是近视防控闭环管理重要一环"),
        window.React.createElement('p', { className: "mb-4 text-lg indent-8" },
            "倡导学生合理膳食，注重营养均衡，增加富含维生素 A、C、E、叶黄素等营养素的食物摄入，如胡萝卜、橙子、蓝莓、西兰花等水果蔬菜，这些营养成分对视网膜健康和视觉健康保护具有重要作用。同时，减少高糖、高脂肪、高盐等不健康食品的摄取，如碳酸饮料、油炸食品、甜品等，避免因营养失衡影响视觉健康发育。"
        ),

        window.React.createElement('h3', { className: "text-xl font-bold mb-2" }, "（五）多参加户外活动，充分'目'浴阳光"),
        window.React.createElement('p', { className: "mb-4 text-lg indent-8" },
            "研究表明，'目'浴阳光利于产生多巴胺，能有效抑制眼轴增长，达到预防近视、控制近视进展的作用。学校内，要做到上课不拖堂，课间清堂，让学生多到户外活动，'目'浴阳光。在家里，也要告知家长多让孩子参加户外活动，'目'浴阳光，同时还能促进身体骨骼发育，利于学生全面健康。"
        ),
        
        window.React.createElement('h3', { className: "text-xl font-bold mb-2" }, "（六）保证充足睡眠，减缓眼轴过快增长"),
        window.React.createElement('p', { className: "mb-4 text-lg indent-8" },
            "每日规律充足的睡眠能够保证孩子身体昼夜节律，维持体内激素分泌稳定，减缓眼轴快速生长。"
        ),

        window.React.createElement('h3', { className: "text-xl font-bold mb-2" }, "（七）减少使用电子设备时间，为近视防控减轻负担"),
        window.React.createElement('p', { className: "mb-4 text-lg indent-8" },
            "严格控制学生使用电子设备的时长，是近视防控的关键举措之一。学校内，要严格遵守电子屏幕教学时长不高于 30%的规定，在教研工作中，缩短课堂使用电子屏幕时间。电子屏幕因角度不同，对视觉健康的影响不同，两侧学生看屏幕会比中间学生眼睛更易疲劳，长时间看不清，会增加发生斜视的风险。另外，电子屏幕教学不能实现眼球扫视功能，易造成视疲劳，加快近视的发生发展。禁止布置手机作业，同时告知家长做好家庭手机模范带头及手机管理，防止迷恋手机游戏、刷短视频等，易造成眼干、眼涩、眼疲劳，眼轴每增长 1mm，屈光度数将增长 250-300 度，若长此以往，近视会快速发生，高度近视的快速发展。"
        ),

        window.React.createElement('h3', { className: "text-xl font-bold mb-2" }, "（八）寒暑假前，要做好近视防控的教育"),
        window.React.createElement('p', { className: "mb-4 text-lg indent-8" },
            "临床数据表明，寒暑假是学生近视的高发时段。尽管寒暑假期间学生离校，但近视防控工作不能松懈。学校应通过多种渠道，如校园官网、微信公众号、班级群等媒体平台，发布寒暑假近视防控科普知识与温馨提示；放假前组织线上、线下家长会，向家长详细讲解寒暑假期间近视防控的重要性与方法技巧；开展科普教育活动，如制作生动有趣的科普短视频、举办线上知识问答竞赛等，提高学生和家长的近视防控意识。同时，为学生制定个性化的假期用眼健康计划，明确学习时间安排、电子设备使用规范、户外活动任务等，并要求家长切实监督执行。开学后，对学生的假期用眼情况进行全面检查与总结评估，针对存在的问题及时调整防控策略，确保学生在假期中视觉质量健康得到有效保护。"
        ),

        window.React.createElement('p', { className: "mt-8 text-lg font-bold text-center" },
            "儿童青少年近视防控是一项长期的马拉松工程，需要政府（教育、卫健）、学校、家庭、学生及医疗机构齐抓共管，共同发力，做好近视防控闭环管理，守护孩子们的清晰世界，光明未来！"
        )
    );
};
	
	
	
	
    
    // ==================== 图标组件 ====================
    const UploadIcon = () => window.React.createElement('span', { className: 'text-blue-500' }, '📤');
    const FileTextIcon = () => window.React.createElement('span', { className: 'text-blue-500' }, '📄');
    const PrinterIcon = () => window.React.createElement('span', { className: 'text-green-500' }, '🖨️');
    const AlertCircleIcon = () => window.React.createElement('span', { className: 'text-red-500' }, '⚠️');
    const UsersIcon = () => window.React.createElement('span', { className: 'text-purple-500' }, '👥');
    const EyeIcon = () => window.React.createElement('span', { className: 'text-blue-500' }, '👁️');
    const BarChartIcon = () => window.React.createElement('span', { className: 'text-green-500' }, '📊');
    const TableIcon = () => window.React.createElement('span', { className: 'text-orange-500' }, '📋');
    const LogoutIcon = () => window.React.createElement('span', { className: 'text-red-500' }, '🚪');
    
    // ==================== 图表组件 ====================
    const GradeMyopiaChart = ({ stats2025 }) => {
        const chartRef = useRef(null);
        const chartInstance = useRef(null);
        
        useEffect(() => {
            if (!stats2025 || stats2025.length === 0 || !chartRef.current) return;
            
            if (chartInstance.current) {
                chartInstance.current.destroy();
            }
            
            const ctx = chartRef.current.getContext('2d');
            const grades = stats2025.map(s => s.grade);
            const rates = stats2025.map(s => s.myopiaRate);
            const colors = rates.map(rate => 'rgba(59, 130, 246, 0.7)');
            
            chartInstance.current = new window.Chart(ctx, {
                type: 'bar',
                data: {
                    labels: grades,
                    datasets: [{
                        label: '近视率 (%)',
                        data: rates,
                        backgroundColor: colors,
                        borderColor: colors.map(c => c.replace('0.7', '1')),
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    const grade = grades[context.dataIndex];
                                    const stat = stats2025.find(s => s.grade === grade);
                                    return [
                                        `年级: ${grade}`,
                                        `近视率: ${context.parsed.y.toFixed(2)}%`,
                                        `近视人数: ${stat?.myopiaCount || 0}`,
                                        `总人数: ${stat?.totalCount || 0}`
                                    ];
                                }
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            max: 100,
                            title: { display: true, text: '近视率 (%)' }
                        },
                        x: {
                            title: { display: true, text: '年级' }
                        }
                    }
                }
            });
            
            return () => {
                if (chartInstance.current) {
                    chartInstance.current.destroy();
                }
            };
        }, [stats2025]);
        
        return window.React.createElement('div', { className: "chart-container" },
            window.React.createElement('canvas', { ref: chartRef })
        );
    };
    
    const GradeClassChart = ({ grade, classData, year }) => {
        const chartRef = useRef(null);
        const chartInstance = useRef(null);
        
        useEffect(() => {
            if (!classData || classData.length === 0 || !chartRef.current) return;
            
            if (chartInstance.current) {
                chartInstance.current.destroy();
            }
            
            const ctx = chartRef.current.getContext('2d');
            const sortedClassData = [...classData].sort((a, b) => 
                getClassNumber(a.className) - getClassNumber(b.className)
            );
            
            const classNames = sortedClassData.map(c => c.className);
            const rates = sortedClassData.map(c => c.myopiaRate);
            const colors = rates.map(rate => 'rgba(59, 130, 246, 0.7)');
            
            chartInstance.current = new window.Chart(ctx, {
                type: 'bar',
                data: {
                    labels: classNames,
                    datasets: [{
                        label: '班级近视率 (%)',
                        data: rates,
                        backgroundColor: colors,
                        borderColor: colors.map(c => c.replace('0.7', '1')),
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        title: {
                            display: true,
                            text: `${grade} ${year}年各班级近视率`,
                            font: { size: 14 }
                        },
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    const className = classNames[context.dataIndex];
                                    const classStat = sortedClassData.find(c => c.className === className);
                                    return [
                                        `班级: ${className}`,
                                        `近视率: ${context.parsed.y.toFixed(2)}%`,
                                        `近视人数: ${classStat?.myopiaCount || 0}`,
                                        `总人数: ${classStat?.totalCount || 0}`
                                    ];
                                }
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            max: 100,
                            title: { display: true, text: '近视率 (%)' }
                        },
                        x: {
                            title: { display: true, text: '班级' }
                        }
                    }
                }
            });
            
            return () => {
                if (chartInstance.current) {
                    chartInstance.current.destroy();
                }
            };
        }, [grade, classData, year]);
        
        return window.React.createElement('div', { className: "chart-container" },
            window.React.createElement('canvas', { ref: chartRef })
        );
    };
    
    // ==================== 页面组件 ====================
    const CoverPage = ({ schoolName, year, month }) => {
        return window.React.createElement('div', {
            className: "w-full min-h-[1123px] bg-white flex flex-col items-center justify-between py-40 px-20 break-after-page print:break-after-page mb-8 shadow-md print:shadow-none mx-auto max-w-[794px] print-container"
        },
            window.React.createElement('div', { className: "text-center space-y-8 mt-20" },
                window.React.createElement('h1', { className: "text-4xl font-bold font-serif tracking-wider text-black" }, schoolName),
                window.React.createElement('h2', { className: "text-4xl font-bold font-serif tracking-wider text-black" }, "视觉健康筛查建档报告")
            ),
            window.React.createElement('div', { className: "text-xl font-serif font-medium mb-20" }, `报告日期：${year} 年 ${month} 月`)
        );
    };
    
    const ClassIndicatorsTable = ({ data2025 }) => {
        if (!data2025 || data2025.length === 0) {
            return window.React.createElement('div', { className: "text-gray-500 text-center py-8" }, "暂无班级指标数据");
        }
        
        const groupedByGrade = {};
        data2025.forEach(item => {
            if (!groupedByGrade[item.grade]) {
                groupedByGrade[item.grade] = [];
            }
            groupedByGrade[item.grade].push(item);
        });
        
        const gradeStats = calculateGradeStats(data2025);
        
        const tables = Object.entries(groupedByGrade)
            .sort(([gradeA], [gradeB]) => getGradeRank(gradeA) - getGradeRank(gradeB))
            .map(([grade, classes]) => {
                const sortedClasses = [...classes].sort((a, b) => 
                    getClassNumber(a.className) - getClassNumber(b.className)
                );
                
                const rows = sortedClasses.map((cls, idx) =>
                    window.React.createElement('tr', { key: idx, className: idx % 2 === 0 ? 'bg-white' : 'bg-gray-50' },
                        window.React.createElement('td', { className: "border border-gray-300 p-2 text-center" }, cls.className),
                        window.React.createElement('td', { className: "border border-gray-300 p-2 text-center" }, cls.totalCount),
                        window.React.createElement('td', { className: "border border-gray-300 p-2 text-center" }, cls.myopiaCount),
                        window.React.createElement('td', { 
                            className: `border border-gray-300 p-2 text-center font-bold` 
                        }, `${cls.myopiaRate.toFixed(2)}%`)
                    )
                );
                
                const gradeStat = gradeStats.find(s => s.grade === grade);
                
                return window.React.createElement('div', { key: grade, className: "mb-8 no-break" },
                    window.React.createElement('h3', { className: "text-xl font-bold mb-4 text-blue-600" }, 
                        `${grade} - 共 ${classes.length} 个班级，${gradeStat?.totalCount || 0} 名学生，近视率：${gradeStat?.myopiaRate?.toFixed(2) || '0.00'}%`
                    ),
                    window.React.createElement('div', { className: "overflow-x-auto" },
                        window.React.createElement('table', { className: "w-full border-collapse border border-gray-300 text-sm class-detail-table" },
                            window.React.createElement('thead', null,
                                window.React.createElement('tr', { className: "bg-gray-100" },
                                    window.React.createElement('th', { className: "border border-gray-300 p-2" }, "班级"),
                                    window.React.createElement('th', { className: "border border-gray-300 p-2" }, "学生总数"),
                                    window.React.createElement('th', { className: "border border-gray-300 p-2" }, "近视人数"),
                                    window.React.createElement('th', { className: "border border-gray-300 p-2" }, "近视率(%)")
                                )
                            ),
                            window.React.createElement('tbody', null, rows)
                        )
                    ),
                    window.React.createElement('div', { className: "mt-6" },
                        window.React.createElement(GradeClassChart, { grade: grade, classData: sortedClasses, year: 2025 })
                    )
                );
            });
        
        return window.React.createElement('div', {
            className: "w-full bg-white px-8 py-8 mb-8 shadow-md print:shadow-none mx-auto max-w-[794px] print-container text-justify leading-relaxed text-gray-800 print:break-after-page"
        },
            window.React.createElement('h2', { className: "text-2xl font-bold mb-6 text-center" }, "2025年下半年各班学生指标明细"),
            ...tables
        );
    };
    
    const NonMyopiaStudentsTable = ({ studentGroups }) => {
        if (!studentGroups || studentGroups.length === 0) {
            return window.React.createElement('div', { className: "text-gray-500 text-center py-8" }, "请上传学生明细数据文件以查看不近视学生名单");
        }
        
        const tables = studentGroups.map((group, groupIndex) => {
            const nonMyopiaStudents = group.students.filter(s => s.是否近视 !== '近视');
            
            if (nonMyopiaStudents.length === 0) {
                return window.React.createElement('div', { key: `${group.grade}-${group.className}`, className: "mb-6 no-break" },
                    window.React.createElement('h3', { className: "text-lg font-bold mb-3 text-green-600" }, 
                        `${group.grade} ${group.className} - 无不近视学生`
                    )
                );
            }
            
            const rows = nonMyopiaStudents.map((student, idx) =>
                window.React.createElement('tr', { key: idx, className: idx % 2 === 0 ? 'bg-white' : 'bg-green-50' },
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, idx + 1),
                    window.React.createElement('td', { className: "border border-gray-300 p-1" }, student.姓名),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.性别),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.裸眼右眼.toFixed(1)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.裸眼左眼.toFixed(1)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.球镜右.toFixed(2)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.柱镜右.toFixed(2)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.轴位右),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.球镜左.toFixed(2)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.柱镜左.toFixed(2)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.轴位左),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.戴镜类型)
                )
            );
            
            return window.React.createElement('div', { key: `${group.grade}-${group.className}`, className: "mb-8 no-break" },
                window.React.createElement('h3', { className: "text-lg font-bold mb-3 text-green-600" }, 
                    `${group.grade} ${group.className} - 不近视学生名单（共 ${nonMyopiaStudents.length} 人）`
                ),
                window.React.createElement('div', { className: "overflow-x-auto" },
                    window.React.createElement('table', { className: "w-full border-collapse border border-gray-300 student-table" },
                        window.React.createElement('thead', null,
                            window.React.createElement('tr', { className: "bg-green-100" },
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "序号"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "姓名"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "性别"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "裸眼右眼"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "裸眼左眼"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "球镜右"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "柱镜右"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "轴位右"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "球镜左"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "柱镜左"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "轴位左"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "戴镜类型")
                            )
                        ),
                        window.React.createElement('tbody', null, rows)
                    )
                ),
                window.React.createElement('div', { className: "mt-3 p-2 bg-green-50 rounded text-xs text-gray-600" },
                    `注：裸眼视力为5分记录法，球镜和柱镜单位为D，轴位单位为度。`
                )
            );
        });
        
        return window.React.createElement('div', {
            className: "w-full bg-white px-8 py-8 mb-8 shadow-md print:shadow-none mx-auto max-w-[794px] print-container text-justify leading-relaxed text-gray-800 print:break-after-page"
        },
            window.React.createElement('h2', { className: "text-2xl font-bold mb-6 text-center" }, "各班级不近视学生名单及视力数据"),
            window.React.createElement('div', { className: "mb-6 bg-green-50 p-3 rounded-lg border border-green-200" },
                window.React.createElement('h3', { className: "text-sm font-bold mb-1 text-green-700" }, "数据说明"),
                window.React.createElement('ul', { className: "text-xs text-gray-700 space-y-1" },
                    window.React.createElement('li', null, "• 裸眼视力：采用5分记录法，根据年龄不同，5岁以上正常视力一般为5.0及以上"),
                    window.React.createElement('li', null, "• 球镜：近视或远视度数，负值为近视，正值为远视"),
                    window.React.createElement('li', null, "• 柱镜：散光度数"),
                    window.React.createElement('li', null, "• 轴位：散光方向，0-180度")
                )
            ),
            ...tables
        );
    };
    
    const StudentDetailsTable = ({ studentGroups }) => {
        if (!studentGroups || studentGroups.length === 0) {
            return window.React.createElement('div', { className: "text-gray-500 text-center py-8" }, "请上传学生明细数据文件以查看详细学生数据");
        }
        
        const tables = studentGroups.map((group, groupIndex) => {
            const myopiaCount = group.students.filter(s => s.是否近视 === '近视').length;
            const myopiaRate = (myopiaCount / group.students.length) * 100;
            const glassesCount = group.students.filter(s => s.戴镜类型 !== '不戴镜').length;
            
            const rows = group.students.map((student, idx) =>
                window.React.createElement('tr', { key: idx, className: idx % 2 === 0 ? 'bg-white' : 'bg-gray-50' },
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, idx + 1),
                    window.React.createElement('td', { className: "border border-gray-300 p-1" }, student.姓名),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.性别),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.裸眼右眼.toFixed(1)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.裸眼左眼.toFixed(1)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.球镜右.toFixed(2)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.柱镜右.toFixed(2)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.轴位右),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.球镜左.toFixed(2)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.柱镜左.toFixed(2)),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.轴位左),
                    window.React.createElement('td', { className: "border border-gray-300 p-1 text-center" }, student.戴镜类型),
                    window.React.createElement('td', { 
                        className: `border border-gray-300 p-1 text-center font-medium ${student.是否近视 === '近视' ? 'text-red-600' : 'text-green-600'}` 
                    }, student.是否近视)
                )
            );
            
            return window.React.createElement('div', { key: `${group.grade}-${group.className}`, className: "mb-8 no-break" },
                window.React.createElement('h3', { className: "text-lg font-bold mb-3 text-blue-600" }, 
                    `${group.grade} ${group.className} - 全班学生名单（共 ${group.students.length} 人）`
                ),
                window.React.createElement('div', { className: "overflow-x-auto" },
                    window.React.createElement('table', { className: "w-full border-collapse border border-gray-300 student-table" },
                        window.React.createElement('thead', null,
                            window.React.createElement('tr', { className: "bg-gray-100" },
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "序号"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "姓名"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "性别"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "裸眼右眼"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "裸眼左眼"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "球镜右"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "柱镜右"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "轴位右"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "球镜左"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "柱镜左"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "轴位左"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "戴镜类型"),
                                window.React.createElement('th', { className: "border border-gray-300 p-1" }, "是否近视")
                            )
                        ),
                        window.React.createElement('tbody', null, rows)
                    )
                ),
                window.React.createElement('div', { className: "mt-3 p-2 bg-blue-50 rounded text-xs" },
                    window.React.createElement('div', { className: "flex flex-wrap gap-4" },
                        window.React.createElement('div', { className: "flex items-center" },
                            window.React.createElement('span', { className: "font-medium mr-1" }, "班级近视率:"),
                            window.React.createElement('span', { className: "font-bold text-blue-700" }, `${myopiaRate.toFixed(2)}%`)
                        ),
                        window.React.createElement('div', { className: "flex items-center" },
                            window.React.createElement('span', { className: "font-medium mr-1" }, "近视人数:"),
                            window.React.createElement('span', { className: "font-bold text-red-600" }, myopiaCount)
                        ),
                        window.React.createElement('div', { className: "flex items-center" },
                            window.React.createElement('span', { className: "font-medium mr-1" }, "戴镜人数:"),
                            window.React.createElement('span', { className: "font-bold text-purple-600" }, glassesCount)
                        ),
                        window.React.createElement('div', { className: "flex items-center" },
                            window.React.createElement('span', { className: "font-medium mr-1" }, "不近视人数:"),
                            window.React.createElement('span', { className: "font-bold text-green-600" }, group.students.length - myopiaCount)
                        )
                    )
                ),
                groupIndex < studentGroups.length - 1 && window.React.createElement('div', { className: "mt-6 border-t border-gray-300" })
            );
        });
        
        return window.React.createElement('div', {
            className: "w-full bg-white px-8 py-8 mb-8 shadow-md print:shadow-none mx-auto max-w-[794px] print-container text-justify leading-relaxed text-gray-800 print:break-after-page"
        },
            window.React.createElement('h2', { className: "text-2xl font-bold mb-6 text-center" }, "学生视力筛查明细数据"),
            ...tables
        );
    };
    
    const DataOverview = ({ data2024, data2025, studentGroups }) => {
        const totalStudents = data2025.reduce((acc, curr) => acc + curr.totalCount, 0);
        const totalMyopia = data2025.reduce((acc, curr) => acc + curr.myopiaCount, 0);
        const totalRate2025 = (totalMyopia / totalStudents) * 100;
        
        const totalStudents24 = data2024.reduce((acc, curr) => acc + curr.totalCount, 0);
        const totalMyopia24 = data2024.reduce((acc, curr) => acc + curr.myopiaCount, 0);
        const totalRate2024 = (totalMyopia24 / totalStudents24) * 100;
        
        const deltaTotal = totalRate2025 - totalRate2024;
        const gradeCount = new Set(data2025.map(d => d.grade)).size;
        const classCount = data2025.length;
        
        const stats2024 = calculateGradeStats(data2024);
        const stats2025 = calculateGradeStats(data2025);
        const cohorts = analyzeCohorts(data2024, data2025);
        
        const cohortGroups = Array.from(new Set(cohorts.map(c => c.grade2025))).map(targetGrade => {
            const groupData = cohorts.filter(c => c.grade2025 === targetGrade);
            const prevGrade = groupData[0].grade2024;
            
            const prevStats = stats2024.find(s => s.grade === prevGrade);
            const currStats = stats2025.find(s => s.grade === targetGrade);
            
            return {
                prevGrade,
                currGrade: targetGrade,
                prevRate: prevStats ? prevStats.myopiaRate : 0,
                currRate: currStats ? currStats.myopiaRate : 0,
                delta: (currStats && prevStats) ? currStats.myopiaRate - prevStats.myopiaRate : 0
            };
        }).sort((a, b) => getGradeRank(a.currGrade) - getGradeRank(b.currGrade));
        
        const sortedCohorts = [...cohorts].sort((a, b) => b.delta - a.delta);
        const topIncreases = sortedCohorts.filter(c => c.delta > 0).slice(0, 5);
        const topDecreases = sortedCohorts.filter(c => c.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 5);
        
        const cohortTableRows = [];
        
        stats2025.filter(s => !cohortGroups.find(c => c.currGrade === s.grade)).forEach(s => {
            cohortTableRows.push(
                window.React.createElement('tr', { key: s.grade },
                    window.React.createElement('td', { className: "border border-black p-2" }, `本期${s.grade}`),
                    window.React.createElement('td', { className: "border border-black p-2" }, "近视率"),
                    window.React.createElement('td', { className: "border border-black p-2" }, "/%"),
                    window.React.createElement('td', { className: "border border-black p-2" }, `${s.myopiaRate.toFixed(2)}%`),
                    window.React.createElement('td', { className: "border border-black p-2" }, "/%")
                )
            );
        });
        
        cohortGroups.forEach((group, idx) => {
            cohortTableRows.push(
                window.React.createElement('tr', { key: `group-${idx}` },
                    window.React.createElement('td', { className: "border border-black p-2" },
                        window.React.createElement('div', null, `本期${group.currGrade}`),
                        window.React.createElement('div', { className: "text-gray-500" }, `上期${group.prevGrade}`)
                    ),
                    window.React.createElement('td', { className: "border border-black p-2 align-middle" }, "近视率"),
                    window.React.createElement('td', { className: "border border-black p-2 align-middle" }, `${group.prevRate.toFixed(2)}%`),
                    window.React.createElement('td', { className: "border border-black p-2 align-middle" }, `${group.currRate.toFixed(2)}%`),
                    window.React.createElement('td', { className: "border border-black p-2 align-middle" }, `${group.delta > 0 ? '+' : ''}${group.delta.toFixed(2)}%`)
                )
            );
        });
        
        const classTableRows = [];
        
        cohortGroups.forEach(group => {
            const classComparisons = cohorts.filter(c => c.grade2025 === group.currGrade);
            classComparisons.forEach((cls, idx) => {
                if (idx === 0) {
                    classTableRows.push(
                        window.React.createElement('tr', { key: `${group.currGrade}-${cls.className}` },
                            window.React.createElement('td', { 
                                className: "border border-black p-1 align-middle", 
                                rowSpan: classComparisons.length 
                            },
                                window.React.createElement('div', null, `本期${group.currGrade}`),
                                window.React.createElement('div', { className: "text-gray-500" }, `上期${group.prevGrade}`)
                            ),
                            window.React.createElement('td', { className: "border border-black p-1" }, cls.className),
                            window.React.createElement('td', { className: "border border-black p-1" }, "近视率"),
                            window.React.createElement('td', { className: "border border-black p-1" }, `${cls.rate2024.toFixed(2)}%`),
                            window.React.createElement('td', { className: "border border-black p-1" }, `${cls.rate2025.toFixed(2)}%`),
                            window.React.createElement('td', { className: "border border-black p-1" }, `${cls.delta > 0 ? '+' : ''}${cls.delta.toFixed(2)}%`)
                        )
                    );
                } else {
                    classTableRows.push(
                        window.React.createElement('tr', { key: `${group.currGrade}-${cls.className}-${idx}` },
                            window.React.createElement('td', { className: "border border-black p-1" }, cls.className),
                            window.React.createElement('td', { className: "border border-black p-1" }, "近视率"),
                            window.React.createElement('td', { className: "border border-black p-1" }, `${cls.rate2024.toFixed(2)}%`),
                            window.React.createElement('td', { className: "border border-black p-1" }, `${cls.rate2025.toFixed(2)}%`),
                            window.React.createElement('td', { className: "border border-black p-1" }, `${cls.delta > 0 ? '+' : ''}${cls.delta.toFixed(2)}%`)
                        )
                    );
                }
            });
        });
        
        stats2025.filter(s => !cohortGroups.find(c => c.currGrade === s.grade)).forEach(s => {
            const classes = data2025.filter(d => d.grade === s.grade)
                .sort((a, b) => getClassNumber(a.className) - getClassNumber(b.className));
            classes.forEach((cls, idx) => {
                if (idx === 0) {
                    classTableRows.push(
                        window.React.createElement('tr', { key: `${s.grade}-${cls.className}` },
                            window.React.createElement('td', { 
                                className: "border border-black p-1 align-middle", 
                                rowSpan: classes.length 
                            }, `本期${s.grade}`),
                            window.React.createElement('td', { className: "border border-black p-1" }, cls.className),
                            window.React.createElement('td', { className: "border border-black p-1" }, "近视率"),
                            window.React.createElement('td', { className: "border border-black p-1" }, "/%"),
                            window.React.createElement('td', { className: "border border-black p-1" }, `${cls.myopiaRate.toFixed(2)}%`),
                            window.React.createElement('td', { className: "border border-black p-1" }, "/%")
                        )
                    );
                } else {
                    classTableRows.push(
                        window.React.createElement('tr', { key: `${s.grade}-${cls.className}-${idx}` },
                            window.React.createElement('td', { className: "border border-black p-1" }, cls.className),
                            window.React.createElement('td', { className: "border border-black p-1" }, "近视率"),
                            window.React.createElement('td', { className: "border border-black p-1" }, "/%"),
                            window.React.createElement('td', { className: "border border-black p-1" }, `${cls.myopiaRate.toFixed(2)}%`),
                            window.React.createElement('td', { className: "border border-black p-1" }, "/%")
                        )
                    );
                }
            });
        });
        
        return window.React.createElement('div', {
            className: "w-full bg-white px-12 py-12 mb-8 shadow-md print:shadow-none mx-auto max-w-[794px] print-container text-justify leading-relaxed text-gray-800 print:break-after-page"
        },
            window.React.createElement('h2', { className: "text-2xl font-bold mb-4" }, "一、数据概况"),
            window.React.createElement('p', { className: "mb-4 text-lg indent-8" }, 
                `本次视觉健康筛查建档对全校 ${gradeCount} 个级部，共 ${classCount} 个班级的 ${totalStudents} 名学生进行了建档筛查，本次全校筛查近视率与 2024 年 11 月筛查对比（同比）如下表：`
            ),
            window.React.createElement('table', { className: "w-full border-collapse border border-black mb-4 text-center" },
                window.React.createElement('thead', null,
                    window.React.createElement('tr', { className: "bg-gray-100" },
                        window.React.createElement('th', { className: "border border-black p-2" }, "指标"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "2024 年下半年"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "2025 年下半年"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "±%")
                    )
                ),
                window.React.createElement('tbody', null,
                    window.React.createElement('tr', null,
                        window.React.createElement('td', { className: "border border-black p-2" }, "近视率"),
                        window.React.createElement('td', { className: "border border-black p-2" }, `${totalRate2024.toFixed(2)}%`),
                        window.React.createElement('td', { className: "border border-black p-2" }, `${totalRate2025.toFixed(2)}%`),
                        window.React.createElement('td', { className: "border border-black p-2" }, `${deltaTotal > 0 ? '+' : ''}${deltaTotal.toFixed(2)}%`)
                    )
                )
            ),
            window.React.createElement('p', { className: "mb-8 text-lg indent-8" }, 
                `本次筛查较同期${deltaTotal > 0 ? '上升' : '下降'} ${Math.abs(deltaTotal).toFixed(2)}%。`
            ),
            
            window.React.createElement('h2', { className: "text-2xl font-bold mb-4" }, "二、同一群体近视率对比情况"),
            window.React.createElement('h4', { className: "text-lg font-bold mb-2 pl-4 italic" }, "1. 级部近视率对比(同比)"),
            
            window.React.createElement('table', { className: "w-full border-collapse border border-black mb-6 text-center text-sm" },
                window.React.createElement('thead', null,
                    window.React.createElement('tr', { className: "bg-gray-100" },
                        window.React.createElement('th', { className: "border border-black p-2" }, "级部"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "指标"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "2024 年下半年"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "2025 年下半年"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "±%")
                    )
                ),
                window.React.createElement('tbody', null, cohortTableRows)
            ),
            
            window.React.createElement('h4', { className: "text-lg font-bold mb-2 pl-4 italic" }, "2. 班级近视率对比（同比）"),
            window.React.createElement('div', { className: "overflow-x-auto" },
                window.React.createElement('table', { className: "w-full border-collapse border border-black mb-6 text-center text-xs" },
                    window.React.createElement('thead', null,
                        window.React.createElement('tr', { className: "bg-gray-100" },
                            window.React.createElement('th', { className: "border border-black p-1" }, "级部"),
                            window.React.createElement('th', { className: "border border-black p-1" }, "班级"),
                            window.React.createElement('th', { className: "border border-black p-1" }, "指标"),
                            window.React.createElement('th', { className: "border border-black p-1" }, "2024 年下半年"),
                            window.React.createElement('th', { className: "border border-black p-1" }, "2025 年下半年"),
                            window.React.createElement('th', { className: "border border-black p-1" }, "±%")
                        )
                    ),
                    window.React.createElement('tbody', null, classTableRows)
                )
            ),
            
            window.React.createElement('p', { className: "mb-4 text-lg indent-8" },
                `班级层面的近视率方面，下降幅度前 5 位分别是${
                    topDecreases.map((c, i) => 
                        `${c.grade2025}${c.className} (${c.delta.toFixed(2)}%)${i < topDecreases.length - 1 ? '，' : ''}`
                    ).join('') || '无'
                }；上升幅度前 5 位分别是${
                    topIncreases.map((c, i) => 
                        `${c.grade2025}${c.className} (+${c.delta.toFixed(2)}%)${i < topIncreases.length - 1 ? '，' : ''}`
                    ).join('') || '无'
                }。`
            )
        );
    };
    
    const HistoricalComparison = ({ data2024, data2025 }) => {
        const stats2024 = calculateGradeStats(data2024);
        const stats2025 = calculateGradeStats(data2025);
        
        const comparison = stats2025.map(s25 => {
            const s24 = stats2024.find(s => s.grade === s25.grade);
            return {
                grade: s25.grade,
                rate2024: s24 ? s24.myopiaRate : null,
                rate2025: s25.myopiaRate,
                delta: s24 ? s25.myopiaRate - s24.myopiaRate : null
            };
        }).sort((a, b) => getGradeRank(a.grade) - getGradeRank(b.grade));
        
        const comparisonRows = comparison.map((row, idx) =>
            window.React.createElement('tr', { key: idx },
                window.React.createElement('td', { className: "border border-black p-2" }, `本期${row.grade}`),
                window.React.createElement('td', { className: "border border-black p-2" }, "近视率"),
                window.React.createElement('td', { className: "border border-black p-2" }, row.rate2024 !== null ? `${row.rate2024.toFixed(2)}%` : '-'),
                window.React.createElement('td', { className: "border border-black p-2" }, `${row.rate2025.toFixed(2)}%`),
                window.React.createElement('td', { className: "border border-black p-2" },
                    row.delta !== null ? `${row.delta > 0 ? '+' : ''}${row.delta.toFixed(2)}%` : '-'
                )
            )
        );
        
        return window.React.createElement('div', {
            className: "w-full bg-white px-12 py-12 mb-8 shadow-md print:shadow-none mx-auto max-w-[794px] print-container text-justify leading-relaxed text-gray-800 print:break-after-page"
        },
            window.React.createElement('h2', { className: "text-2xl font-bold mb-4" }, "三、去年同期相同学段的级部同比"),
            window.React.createElement('table', { className: "w-full border-collapse border border-black mb-6 text-center" },
                window.React.createElement('thead', null,
                    window.React.createElement('tr', { className: "bg-gray-100" },
                        window.React.createElement('th', { className: "border border-black p-2" }, "级部"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "指标"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "2024 年下半年"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "2025 年下半年*"),
                        window.React.createElement('th', { className: "border border-black p-2" }, "±%")
                    )
                ),
                window.React.createElement('tbody', null, comparisonRows)
            ),
            window.React.createElement('p', { className: "text-xs text-gray-500 mb-4" }, "*注：表头日期根据实际数据对应。"),
            window.React.createElement('p', { className: "mb-4 text-lg indent-8" }, 
                "去年同期同学段对比，能反映学校每个级部的近视管理状态，助力学校找出造成学校近视率同比变化的原因。"
            )
        );
    };
    
    // ==================== 主应用组件 ====================
    const App = () => {
        const [file2024, setFile2024] = useState(null);
        const [file2025, setFile2025] = useState(null);
        const [fileExcel, setFileExcel] = useState(null);
        const [reportData, setReportData] = useState(null);
        const [error, setError] = useState('');
        const [loading, setLoading] = useState(false);
        
        const handleFileUpload = (e, fileType) => {
            if (e.target.files && e.target.files[0]) {
                if (fileType === '2024') setFile2024(e.target.files[0]);
                else if (fileType === '2025') setFile2025(e.target.files[0]);
                else if (fileType === 'excel') setFileExcel(e.target.files[0]);
                setError('');
            }
        };
        
        const generateReport = async () => {
            if (!file2024 || !file2025) {
                setError('请上传两个年份的数据文件。');
                return;
            }
            
            setLoading(true);
            try {
                const text2024 = await file2024.text();
                const text2025 = await file2025.text();
                
                const data2024 = parseTXT(text2024);
                const data2025 = parseTXT(text2025);
                
                if (data2024.length === 0 || data2025.length === 0) {
                    setError('解析失败，请检查文件格式是否正确（TXT格式，制表符分隔）。');
                    setLoading(false);
                    return;
                }
                
                let studentGroups = [];
                if (fileExcel) {
                    const excelText = await fileExcel.text();
                    studentGroups = parseExcelData(excelText);
                    
                    if (studentGroups.length === 0) {
                        alert('学生明细数据解析失败，请确保文件格式正确');
                    }
                }
                
                const firstLine2025 = text2025.split('\n')[0];
                const schoolNameMatch = firstLine2025.match(/(.+)2025/);
                const schoolName = schoolNameMatch ? schoolNameMatch[1].trim() : '学校';
                
                setReportData({
                    data2024,
                    data2025,
                    studentGroups,
                    schoolName
                });
            } catch (err) {
                console.error('Error generating report:', err);
                setError('生成报告时发生错误：' + err.message);
            } finally {
                setLoading(false);
            }
        };
        
        const handlePrint = () => {
            window.print();
        };
        
        const handleLogout = () => {
            if (window.AuthSystem) {
                window.AuthSystem.logout();
                window.location.reload();
            }
        };
        
        return window.React.createElement('div', { className: "min-h-screen bg-gray-100 font-sans" },
            window.React.createElement('div', { className: "bg-white shadow-md p-6 mb-8 print:hidden" },
                window.React.createElement('div', { className: "max-w-6xl mx-auto" },
                    window.React.createElement('div', { className: "flex justify-between items-center mb-6" },
                        window.React.createElement('h1', { className: "text-2xl font-bold text-gray-800 flex items-center" },
                            window.React.createElement(FileTextIcon),
                            window.React.createElement('span', { className: "ml-2" }, "视觉健康报告生成平台")
                        ),
                        window.React.createElement('button', {
                            onClick: handleLogout,
                            className: "flex items-center bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-md transition duration-200"
                        },
                            window.React.createElement(LogoutIcon),
                            window.React.createElement('span', { className: "ml-2" }, "退出登录")
                        )
                    ),
                    
                    window.React.createElement('div', { className: "grid grid-cols-1 md:grid-cols-3 gap-6 mb-6" },
                        window.React.createElement('div', { className: "border-2 border-dashed border-gray-300 rounded-lg p-6 flex flex-col items-center justify-center bg-gray-50 hover:bg-gray-100 transition" },
                            window.React.createElement('label', { className: "cursor-pointer flex flex-col items-center w-full" },
                                window.React.createElement(UploadIcon),
                                window.React.createElement('span', { className: "text-sm font-medium text-gray-700" }, "上传 2024 年下半年数据 (TXT)"),
                                window.React.createElement('input', { 
                                    type: "file", 
                                    accept: ".txt", 
                                    onChange: (e) => handleFileUpload(e, '2024'), 
                                    className: "hidden" 
                                }),
                                file2024 && window.React.createElement('span', { className: "mt-2 text-xs text-green-600 font-bold" }, file2024.name)
                            )
                        ),
                        
                        window.React.createElement('div', { className: "border-2 border-dashed border-gray-300 rounded-lg p-6 flex flex-col items-center justify-center bg-gray-50 hover:bg-gray-100 transition" },
                            window.React.createElement('label', { className: "cursor-pointer flex flex-col items-center w-full" },
                                window.React.createElement(UploadIcon),
                                window.React.createElement('span', { className: "text-sm font-medium text-gray-700" }, "上传 2025 年下半年数据 (TXT)"),
                                window.React.createElement('input', { 
                                    type: "file", 
                                    accept: ".txt", 
                                    onChange: (e) => handleFileUpload(e, '2025'), 
                                    className: "hidden" 
                                }),
                                file2025 && window.React.createElement('span', { className: "mt-2 text-xs text-green-600 font-bold" }, file2025.name)
                            )
                        ),
                        
                        window.React.createElement('div', { className: "border-2 border-dashed border-gray-300 rounded-lg p-6 flex flex-col items-center justify-center bg-gray-50 hover:bg-gray-100 transition" },
                            window.React.createElement('label', { className: "cursor-pointer flex flex-col items-center w-full" },
                                window.React.createElement(UsersIcon),
                                window.React.createElement('span', { className: "text-sm font-medium text-gray-700" }, "上传学生明细数据 (TXT)"),
                                window.React.createElement('span', { className: "text-xs text-gray-500 mb-1" }, "包含学生详细信息"),
                                window.React.createElement('input', { 
                                    type: "file", 
                                    accept: ".txt", 
                                    onChange: (e) => handleFileUpload(e, 'excel'), 
                                    className: "hidden" 
                                }),
                                fileExcel && window.React.createElement('span', { className: "mt-2 text-xs text-green-600 font-bold" }, fileExcel.name)
                            )
                        )
                    ),
                    
                    error && window.React.createElement('div', { className: "bg-red-50 text-red-600 p-4 rounded-md flex items-center mb-4" },
                        window.React.createElement(AlertCircleIcon),
                        window.React.createElement('span', { className: "ml-2" }, error)
                    ),
                    
                    window.React.createElement('div', { className: "flex justify-center space-x-4" },
                        window.React.createElement('button', {
                            onClick: generateReport,
                            disabled: !file2024 || !file2025 || loading,
                            className: "px-6 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center"
                        },
                            loading ? [
                                window.React.createElement('svg', {
                                    key: "spinner",
                                    className: "animate-spin -ml-1 mr-3 h-5 w-5 text-white",
                                    xmlns: "http://www.w3.org/2000/svg",
                                    fill: "none",
                                    viewBox: "0 0 24 24"
                                },
                                    window.React.createElement('circle', { className: "opacity-25", cx: "12", cy: "12", r: "10", stroke: "currentColor", strokeWidth: "4" }),
                                    window.React.createElement('path', { className: "opacity-75", fill: "currentColor", d: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" })
                                ),
                                "生成中..."
                            ] : "生成报告预览"
                        ),
                        
                        reportData && window.React.createElement('button', {
                            onClick: handlePrint,
                            className: "px-6 py-2 bg-green-600 text-white rounded-md font-medium hover:bg-green-700 flex items-center transition"
                        },
                            window.React.createElement(PrinterIcon),
                            window.React.createElement('span', { className: "ml-2" }, "打印 / 导出 PDF")
                        )
                    ),
                    
                    window.React.createElement('div', { className: "mt-4 text-xs text-gray-500 text-center" },
                        window.React.createElement('p', null, "提示：点击\"打印/导出 PDF\"后，在目标打印机选择 \"另存为 PDF\" 即可保存文档。"),
                        window.React.createElement('p', { className: "mt-1" }, "学生明细数据文件应包含：姓名、年级、班级、裸眼视力、球镜、柱镜、轴位、是否近视等信息")
                    )
                )
            ),
            
            reportData && window.React.createElement('div', { className: "print:w-full bg-gray-50 print:bg-white" },
    window.React.createElement(CoverPage, {
        schoolName: reportData.schoolName,
        year: 2025,
        month: 12
    }),
    window.React.createElement(DataOverview, {
        data2024: reportData.data2024,
        data2025: reportData.data2025,
        studentGroups: reportData.studentGroups
    }),
    window.React.createElement(ClassIndicatorsTable, { data2025: reportData.data2025 }),
    window.React.createElement(VisualizationSection, {
        studentGroups: reportData.studentGroups,
        data2024: reportData.data2024,
        data2025: reportData.data2025
    }),
    reportData.studentGroups && reportData.studentGroups.length > 0 && 
        window.React.createElement(NonMyopiaStudentsTable, { studentGroups: reportData.studentGroups }),
    reportData.studentGroups && reportData.studentGroups.length > 0 && 
        window.React.createElement(StudentDetailsTable, { studentGroups: reportData.studentGroups }),
    window.React.createElement(HistoricalComparisonFull, {
        data2024: reportData.data2024,
        data2025: reportData.data2025
    })
)
        );
    };
    
    // ==================== 初始化函数 ====================
    function initializeAnalyticsApp() {
        const rootElement = document.getElementById('root');
        if (!rootElement) {
            console.error('找不到根元素 #root');
            return;
        }
        
        try {
            window.ReactDOM.createRoot(rootElement).render(window.React.createElement(App));
            console.log('数据分析系统已初始化');
        } catch (error) {
            console.error('初始化数据分析系统失败:', error);
        }
    }
    
    // 暴露初始化函数
    return {
        initializeAnalyticsApp: initializeAnalyticsApp,
        parseTXT: parseTXT,
        parseExcelData: parseExcelData
    };
})();