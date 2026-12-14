import { isColumnAlwaysEditable } from '@claritynexus/shared';

describe('isColumnAlwaysEditable', () => {
  it('识别 ALL / true / 函数真值', () => {
    const row = { id: 'a', open: true };

    expect(isColumnAlwaysEditable({ editable: 'ALL' }, row)).toBe(true);
    expect(isColumnAlwaysEditable({ editable: true }, row)).toBe(true);
    expect(
      isColumnAlwaysEditable(
        { editable: (target) => target.open },
        row,
        0,
      ),
    ).toBe(true);
  });

  it('false、未配置与函数假值不开启列级始终可编', () => {
    const row = { id: 'a', open: false };

    expect(isColumnAlwaysEditable({ editable: false }, row)).toBe(false);
    expect(isColumnAlwaysEditable({}, row)).toBe(false);
    expect(
      isColumnAlwaysEditable(
        { editable: (target) => target.open },
        row,
      ),
    ).toBe(false);
  });
});
