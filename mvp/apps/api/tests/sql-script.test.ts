import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { splitSqlStatements } from '../src/sqlScript.js';

describe('MySQL setup script parser', () => {
  it('keeps trigger bodies intact when the delimiter changes', () => {
    const sql = `CREATE TABLE sample (id INT);\nDELIMITER $$\nCREATE TRIGGER sample_ai AFTER INSERT ON sample FOR EACH ROW\nBEGIN\n UPDATE sample SET id = id + 1;\nEND$$\nDELIMITER ;\nSELECT 1;`;
    const statements = splitSqlStatements(sql);
    expect(statements).toHaveLength(3);
    expect(statements[1]).toContain('CREATE TRIGGER sample_ai');
    expect(statements[1]).toContain('id = id + 1;');
  });

  it('parses the production schema including all report triggers', () => {
    const schemaPath = fileURLToPath(new URL('../../../../database/schema.sql', import.meta.url));
    const statements = splitSqlStatements(fs.readFileSync(schemaPath, 'utf8'));
    expect(statements.some((statement) => statement.includes('CREATE TRIGGER trg_sales_lines_ai'))).toBe(true);
    expect(statements.some((statement) => statement.includes('CREATE OR REPLACE VIEW v_monthly_recap'))).toBe(true);
    expect(statements.every((statement) => !statement.includes('DELIMITER $$'))).toBe(true);
  });

  it('parses the partner paper import as one idempotent migration', () => {
    const migrationPath = fileURLToPath(new URL('../../../../database/migrations/004_partner_paper_reports.sql', import.meta.url));
    const statements = splitSqlStatements(fs.readFileSync(migrationPath, 'utf8'));
    expect(statements[0]).toBe('USE mood_station_reporting');
    expect(statements.some((statement) => statement.includes("'MSM-028', 'Otak-otak'"))).toBe(true);
    expect(statements.some((statement) => statement.includes("'MSI-049', 'Chitato'"))).toBe(true);
    expect(statements.at(-1)).toBe('COMMIT');
  });
});
