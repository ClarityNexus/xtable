/**
 * 生成私有包文档占位页，保留标题与代码块以便文档站检索和复制
 * @param {string} title - 页面标题
 * @returns {string} Markdown 正文
 */
function unavailableDoc(title) {
  return `# ${title}

当前公开工作区未检出对应的私有能力包，因此这里只显示占位说明。核心表格文档与示例仍可使用。

\`\`\`js
// optional private package
\`\`\`
`;
}

export const pivot = unavailableDoc('透视分析');
export const exportDocs = unavailableDoc('导入、导出与打印');
export const range = unavailableDoc('区域框选');
export const find = unavailableDoc('查找替换');
export const format = unavailableDoc('条件格式');
export const sparkline = unavailableDoc('迷你图');
export const masterDetail = unavailableDoc('主从表格');
export const manufacturing = unavailableDoc('制造业场景契约');
