/**
 * 为组件附加 Vue 插件安装入口，并返回原组件
 * @template {import('vue').Component} T
 * @param {T} component - 要注册的组件
 * @returns {T & Pick<import('../types').InstallableComponent<unknown>, 'install'>} 带有安装方法且保留原有字段的组件
 */
function withInstall(component) {
  const enhanceComponent =
    /** @type {T & Pick<import('../types').InstallableComponent<unknown>, 'install'>} */ (
      component
    );

  /**
   * 将组件注册到指定 Vue 应用
   * @param {import('vue').App} app - Vue 应用实例
   * @param {string} [name] - 注册名称，省略时使用组件名称
   */
  enhanceComponent.install = (app, name) => {
    app.component(name || enhanceComponent.name, component);
  };

  return enhanceComponent;
}

export default withInstall;
