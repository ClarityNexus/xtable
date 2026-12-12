/**
 * 读写浏览器本地演示审计，等待事务完成；不提供服务端可信审计
 * @param {object} [event] - 待追加的运行时事件，省略时读取记录
 * @returns {Promise<Array<object>|void>} 本地记录或追加完成
 */
export async function accessSceneAudit(event) {
  const database = await new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.open(
      'clarity-manufacturing-demo-audit',
      1,
    );

    request.onupgradeneeded = () => {
      request.result.createObjectStore('events', { autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(new Error('本地审计数据库被阻塞，请关闭旧页面后重试。'));
  });

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(
        'events',
        event ? 'readwrite' : 'readonly',
      );

      const store = transaction.objectStore('events');

      const request = event ? store.add(event) : store.getAll();

      transaction.oncomplete = () =>
        resolve(event ? undefined : request.result);
      transaction.onabort = () =>
        reject(
          transaction.error || request.error || new Error('本地审计事务失败'),
        );
      transaction.onerror = () => reject(transaction.error || request.error);
    });
  } finally {
    database.close();
  }
}
