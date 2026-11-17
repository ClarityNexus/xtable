module.exports = {
  presets: [
    [
      '@babel/preset-env',
      {
        useBuiltIns: 'usage',
        corejs: '3',
        loose: true,
        modules: false,
        targets: {
          esmodules: true,
        },
      },
    ],
  ],
  plugins: [
    ['@vue/babel-plugin-jsx'],
    [
      '@babel/plugin-transform-runtime',
      {
        absoluteRuntime: false,
        helpers: true,
        useESModules: false,
      },
    ],
  ],
  comments: false,
};
