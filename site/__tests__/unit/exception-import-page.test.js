import { prepareExceptionImport } from '@claritynexus/manufacturing-scenes';
import {
  MAX_IMPORT_ROWS,
  detectDelimiter,
  parseDelimitedText,
  matrixToImportTable,
  textToImportTable,
} from '../../src/scenes/import-text';
import { isXlsxFile } from '../../src/scenes/import-xlsx';
import {
  countExceptions,
  sampleText,
  summarizeIssues,
} from '../../src/scenes/exception-import-model';

describe('delimited text parsing', () => {
  it('detects tab for Excel paste and comma for CSV', () => {
    expect(detectDelimiter('a\tb\n1\t2')).toBe('\t');
    expect(detectDelimiter('a,b\n1,2')).toBe(',');
    expect(detectDelimiter('single')).toBe('\t');
  });

  it('parses CRLF, trailing newline and a BOM', () => {
    expect(parseDelimitedText('\uFEFFa\tb\r\n1\t2\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('keeps quoted delimiters, escaped quotes and embedded newlines', () => {
    expect(parseDelimitedText('a,b\n"1,5","x ""y""\nz"')).toEqual([
      ['a', 'b'],
      ['1,5', 'x "y"\nz'],
    ]);
  });

  it('keeps empty cells and short rows', () => {
    expect(parseDelimitedText('a\tb\tc\n1\t\t3\n4')).toEqual([
      ['a', 'b', 'c'],
      ['1', '', '3'],
      ['4'],
    ]);
  });

  it('uses the first non-blank line as the header', () => {
    expect(textToImportTable('\n\n 单据号 \t状态\nMO-1\t已下达')).toEqual({
      headers: ['单据号', '状态'],
      rows: [['MO-1', '已下达']],
    });
    expect(textToImportTable('   \n')).toEqual({ headers: [], rows: [] });
  });

  it('rejects input beyond the row limit instead of hanging', () => {
    const text = `h\n${'1\n'.repeat(MAX_IMPORT_ROWS + 2)}`;

    expect(() => parseDelimitedText(text)).toThrow(RangeError);
  });
});

describe('sample import through the page pipeline', () => {
  const asOf = '2026-11-08';

  it('maps the sample headers and explains every unusable row', () => {
    const result = prepareExceptionImport(textToImportTable(sampleText), asOf);

    expect(result.blocked).toBe(false);
    expect(result.summary).toEqual({
      total: 7,
      accepted: 3,
      rejected: 4,
      skipped: 0,
    });
    expect(result.rows.map((row) => row.id)).toEqual([
      'MO-2001',
      'MO-2002',
      'MO-2003',
    ]);
    expect(result.rejected).toEqual([
      { sourceRow: 5, reasons: ['invalid-date'] },
      { sourceRow: 6, reasons: ['ambiguous-date'] },
      { sourceRow: 7, reasons: ['unknown-status'] },
      { sourceRow: 8, reasons: ['duplicate-id'] },
    ]);
  });

  it('summarizes issue groups with errors first', () => {
    const result = prepareExceptionImport(textToImportTable(sampleText), asOf);
    const groups = summarizeIssues(result.issues);

    expect(groups[0].severity).toBe('error');
    expect(groups.at(-1).severity).toBe('warning');
    expect(groups.reduce((sum, item) => sum + item.count, 0)).toBe(
      result.issues.length,
    );
  });

  it('counts rows per exception rule', () => {
    const result = prepareExceptionImport(textToImportTable(sampleText), asOf);

    expect(countExceptions(result.rows)).toEqual({
      shortage: 2,
      overdue: 1,
      'over-plan': 1,
    });
  });
});

describe('xlsx sheet matrix conversion', () => {
  it('uses the first non-blank row as header and keeps serial dates as text', () => {
    expect(
      matrixToImportTable([
        [],
        ['单据号', '交期'],
        ['MO-1', '46332'],
        ['MO-2', null],
      ]),
    ).toEqual({
      headers: ['单据号', '交期'],
      rows: [
        ['MO-1', '46332'],
        ['MO-2', ''],
      ],
    });
    expect(matrixToImportTable([])).toEqual({ headers: [], rows: [] });
  });

  it('rejects sheets beyond the row limit', () => {
    const matrix = [
      ['h'],
      ...Array.from({ length: MAX_IMPORT_ROWS + 1 }, () => ['1']),
    ];

    expect(() => matrixToImportTable(matrix)).toThrow(RangeError);
  });

  it('recognizes xlsx files by extension only', () => {
    expect(isXlsxFile({ name: '欠料.XLSX' })).toBe(true);
    expect(isXlsxFile({ name: '欠料.csv' })).toBe(false);
  });
});
