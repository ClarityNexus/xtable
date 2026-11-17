module.exports = {
  extends: ['@midea-infra/stylelint-config'],
  rules: {
    'csstree/validator': {
      ...require('@midea-infra/stylelint-config').rules['csstree/validator'],
      ignoreProperties: ['min-width', 'max-width', 'grid-template-columns'],
    },
  },
};
