import fs from 'fs';
import path from 'path';
import type { HiveQueryResult, QueryHistoryItem, RestaurantRecord } from '../src/types/zomato';

const HISTORY_FILE = path.resolve(process.cwd(), 'uploads', 'query_history.json');

interface SelectExpr {
  raw: string;
  alias: string;
  agg?: 'COUNT' | 'COUNT_DISTINCT' | 'SUM' | 'AVG' | 'MIN' | 'MAX';
  col?: string;
  roundDigits?: number;
}

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let cur = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        parts.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function parseLiteral(token: string): string | number | null {
  const t = token.trim();
  if (/^null$/i.test(t)) return null;
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
    return t.slice(1, -1);
  }
  const n = Number(t);
  if (!Number.isNaN(n) && t !== '') return n;
  return t;
}

function getField(row: Record<string, unknown>, colName: string): unknown {
  const key = colName.trim().toLowerCase();
  // Support qualified column like r.city or t.cuisine
  const bare = key.includes('.') ? key.split('.').pop()! : key;
  for (const k of Object.keys(row)) {
    if (k.toLowerCase() === bare) return row[k];
  }
  return undefined;
}

function evaluateCondition(row: Record<string, unknown>, expr: string): boolean {
  const trimmed = expr.trim();
  if (!trimmed) return true;

  // Strip outer matching parens
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < trimmed.length; i++) {
      if (trimmed[i] === '(') depth++;
      else if (trimmed[i] === ')') depth--;
      if (depth === 0 && i < trimmed.length - 1) {
        wrapsAll = false;
        break;
      }
    }
    if (wrapsAll) return evaluateCondition(row, trimmed.slice(1, -1));
  }

  // Split by OR at depth 0
  const orParts = splitByLogicalOp(trimmed, 'OR');
  if (orParts.length > 1) {
    return orParts.some((p) => evaluateCondition(row, p));
  }

  // Split by AND at depth 0 (being careful with BETWEEN ... AND ...)
  const andParts = splitByLogicalOp(trimmed, 'AND');
  if (andParts.length > 1) {
    return andParts.every((p) => evaluateCondition(row, p));
  }

  // BETWEEN
  const betweenMatch = trimmed.match(/^([a-zA-Z0-9_.]+)\s+BETWEEN\s+(.+?)\s+AND\s+(.+)$/i);
  if (betweenMatch) {
    const val = Number(getField(row, betweenMatch[1]));
    const low = Number(parseLiteral(betweenMatch[2]));
    const high = Number(parseLiteral(betweenMatch[3]));
    return !Number.isNaN(val) && val >= low && val <= high;
  }

  // IS NOT NULL / IS NULL
  const isNotNullMatch = trimmed.match(/^([a-zA-Z0-9_.]+)\s+IS\s+NOT\s+NULL$/i);
  if (isNotNullMatch) {
    const v = getField(row, isNotNullMatch[1]);
    return v !== null && v !== undefined && String(v).trim() !== '';
  }
  const isNullMatch = trimmed.match(/^([a-zA-Z0-9_.]+)\s+IS\s+NULL$/i);
  if (isNullMatch) {
    const v = getField(row, isNullMatch[1]);
    return v === null || v === undefined || String(v).trim() === '';
  }

  // IN (...)
  const inMatch = trimmed.match(/^([a-zA-Z0-9_.]+)\s+(NOT\s+)?IN\s*\((.+)\)$/i);
  if (inMatch) {
    const isNot = Boolean(inMatch[2]);
    const val = getField(row, inMatch[1]);
    const items = splitTopLevelCommas(inMatch[3]).map((it) => String(parseLiteral(it) ?? '').toLowerCase());
    const found = items.includes(String(val ?? '').toLowerCase());
    return isNot ? !found : found;
  }

  // LIKE / NOT LIKE
  const likeMatch = trimmed.match(/^([a-zA-Z0-9_.]+)\s+(NOT\s+)?LIKE\s+(.+)$/i);
  if (likeMatch) {
    const isNot = Boolean(likeMatch[2]);
    const val = String(getField(row, likeMatch[1]) ?? '');
    const pattern = String(parseLiteral(likeMatch[3]) ?? '');
    const regexStr = '^' + pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$';
    const matches = new RegExp(regexStr, 'i').test(val);
    return isNot ? !matches : matches;
  }

  // Binary comparison
  const compMatch = trimmed.match(/^([a-zA-Z0-9_.()*]+)\s*(=|!=|<>|>=|<=|>|<)\s*(.+)$/);
  if (compMatch) {
    const lhsExpr = compMatch[1].trim();
    const op = compMatch[2];
    const rhsVal = parseLiteral(compMatch[3]);
    let lhsVal: unknown;

    // Support direct lookup for HAVING aliases or row columns
    if (lhsExpr in row) {
      lhsVal = row[lhsExpr];
    } else {
      lhsVal = getField(row, lhsExpr);
    }

    const lhsNum = Number(lhsVal);
    const rhsNum = Number(rhsVal);
    const bothNumeric =
      lhsVal !== '' &&
      lhsVal !== null &&
      lhsVal !== undefined &&
      rhsVal !== null &&
      typeof rhsVal === 'number' &&
      !Number.isNaN(lhsNum) &&
      !Number.isNaN(rhsNum);

    if (bothNumeric) {
      if (op === '=') return lhsNum === rhsNum;
      if (op === '!=' || op === '<>') return lhsNum !== rhsNum;
      if (op === '>') return lhsNum > rhsNum;
      if (op === '<') return lhsNum < rhsNum;
      if (op === '>=') return lhsNum >= rhsNum;
      if (op === '<=') return lhsNum <= rhsNum;
    }

    const ls = String(lhsVal ?? '').toLowerCase();
    const rs = String(rhsVal ?? '').toLowerCase();
    if (op === '=') return ls === rs;
    if (op === '!=' || op === '<>') return ls !== rs;
    if (op === '>') return ls > rs;
    if (op === '<') return ls < rs;
    if (op === '>=') return ls >= rs;
    if (op === '<=') return ls <= rs;
  }

  throw new Error(`Unsupported WHERE/HAVING expression: "${trimmed}"`);
}

function splitByLogicalOp(expr: string, op: 'AND' | 'OR'): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let lastIdx = 0;
  let sawBetween = false;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (depth === 0) {
        if (op === 'AND' && /^\s+BETWEEN\s+/i.test(expr.slice(i))) {
          sawBetween = true;
        }
        const re = new RegExp(`^\\s+${op}\\s+`, 'i');
        const m = expr.slice(i).match(re);
        if (m) {
          if (op === 'AND' && sawBetween) {
            sawBetween = false;
            continue;
          }
          parts.push(expr.slice(lastIdx, i).trim());
          i += m[0].length - 1;
          lastIdx = i + 1;
        }
      }
    }
  }
  parts.push(expr.slice(lastIdx).trim());
  return parts;
}

function parseSelectExpression(expr: string): SelectExpr {
  let clean = expr.trim();
  let alias = clean;

  const asMatch = clean.match(/^(.+?)\s+AS\s+([a-zA-Z_][a-zA-Z0-9_]*)$/i);
  if (asMatch) {
    clean = asMatch[1].trim();
    alias = asMatch[2].trim();
  }

  let roundDigits: number | undefined;
  const roundMatch = clean.match(/^ROUND\s*\(\s*(.+?)\s*,\s*(\d+)\s*\)$/i);
  if (roundMatch) {
    clean = roundMatch[1].trim();
    roundDigits = parseInt(roundMatch[2], 10);
  }

  const countDistinctMatch = clean.match(/^COUNT\s*\(\s*DISTINCT\s+([a-zA-Z0-9_.]+)\s*\)$/i);
  if (countDistinctMatch) {
    return {
      raw: expr,
      alias: asMatch ? alias : `count_distinct_${countDistinctMatch[1]}`,
      agg: 'COUNT_DISTINCT',
      col: countDistinctMatch[1],
      roundDigits,
    };
  }

  const aggMatch = clean.match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(\*|[a-zA-Z0-9_.]+)\s*\)$/i);
  if (aggMatch) {
    const agg = aggMatch[1].toUpperCase() as NonNullable<SelectExpr['agg']>;
    const col = aggMatch[2];
    return {
      raw: expr,
      alias: asMatch ? alias : `${agg.toLowerCase()}_${col === '*' ? 'all' : col}`,
      agg,
      col,
      roundDigits,
    };
  }

  const bareCol = clean.includes('.') ? clean.split('.').pop()! : clean;
  return {
    raw: expr,
    alias: asMatch ? alias : bareCol,
    col: clean,
    roundDigits,
  };
}

function computeAggregate(rows: Record<string, unknown>[], spec: SelectExpr): unknown {
  if (!spec.agg || !spec.col) return null;
  if (spec.agg === 'COUNT') {
    if (spec.col === '*') return rows.length;
    return rows.filter((r) => {
      const v = getField(r, spec.col!);
      return v !== null && v !== undefined && String(v).trim() !== '';
    }).length;
  }
  if (spec.agg === 'COUNT_DISTINCT') {
    const s = new Set(rows.map((r) => String(getField(r, spec.col!) ?? '')));
    return s.size;
  }

  const nums = rows
    .map((r) => Number(getField(r, spec.col!)))
    .filter((n) => !Number.isNaN(n));

  if (nums.length === 0) return 0;

  let result = 0;
  if (spec.agg === 'SUM') result = nums.reduce((a, b) => a + b, 0);
  else if (spec.agg === 'AVG') result = nums.reduce((a, b) => a + b, 0) / nums.length;
  else if (spec.agg === 'MIN') result = Math.min(...nums);
  else if (spec.agg === 'MAX') result = Math.max(...nums);

  const digits = spec.roundDigits ?? (spec.agg === 'AVG' ? 2 : 2);
  const factor = Math.pow(10, digits);
  return Math.round(result * factor) / factor;
}

function buildExplodedCuisineRows(records: RestaurantRecord[]): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const r of records) {
    for (const cuisine of r.cuisine_list) {
      out.push({
        restaurant_id: r.restaurant_id,
        restaurant_name: r.restaurant_name,
        country_code: r.country_code,
        country: r.country,
        city: r.city,
        locality: r.locality,
        cuisine,
        cuisines: r.cuisines,
        average_cost_for_two: r.average_cost_for_two,
        currency: r.currency,
        has_table_booking: r.has_table_booking,
        has_online_delivery: r.has_online_delivery,
        price_range: r.price_range,
        aggregate_rating: r.aggregate_rating,
        rating_text: r.rating_text,
        votes: r.votes,
      });
    }
  }
  return out;
}

class HiveSimulator {
  private history: QueryHistoryItem[] = [];

  constructor() {
    this.loadHistory();
  }

  private loadHistory() {
    try {
      if (fs.existsSync(HISTORY_FILE)) {
        this.history = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8')) as QueryHistoryItem[];
      }
    } catch {
      this.history = [];
    }
  }

  private saveHistory() {
    try {
      const dir = path.dirname(HISTORY_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(HISTORY_FILE, JSON.stringify(this.history.slice(0, 50), null, 2), 'utf-8');
    } catch {
      // Ignore write errors
    }
  }

  public getHistory(): QueryHistoryItem[] {
    return this.history;
  }

  public clearHistory(): void {
    this.history = [];
    this.saveHistory();
  }

  public executeSimulatedQuery(rawSql: string, records: RestaurantRecord[]): HiveQueryResult {
    const started = performance.now();
    const cleanedSql = rawSql
      .split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join(' ')
      .replace(/;+\s*$/, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanedSql) {
      throw new Error('Query cannot be empty.');
    }

    // Handle SHOW TABLES / DESCRIBE utility HiveQL commands
    if (/^SHOW\s+TABLES$/i.test(cleanedSql)) {
      const rows = [
        { tab_name: 'zomato_restaurants', description: 'Main cleaned Zomato restaurant dataset' },
        { tab_name: 'zomato_cuisines', description: 'Exploded cuisine-level analytics view' },
      ];
      return this.recordSuccess(rawSql, ['tab_name', 'description'], rows, started);
    }

    if (/^(DESC|DESCRIBE)\s+([a-zA-Z0-9_.]+)$/i.test(cleanedSql)) {
      const cols = [
        { col_name: 'restaurant_id', data_type: 'INT', comment: 'Unique restaurant ID' },
        { col_name: 'restaurant_name', data_type: 'STRING', comment: 'Normalized restaurant name' },
        { col_name: 'country_code', data_type: 'INT', comment: 'Numeric country code' },
        { col_name: 'country', data_type: 'STRING', comment: 'Mapped country name' },
        { col_name: 'city', data_type: 'STRING', comment: 'Normalized city name' },
        { col_name: 'cuisines', data_type: 'STRING', comment: 'Comma-separated cuisines' },
        { col_name: 'average_cost_for_two', data_type: 'DOUBLE', comment: 'Average cost for 2 guests' },
        { col_name: 'currency', data_type: 'STRING', comment: 'Local currency label' },
        { col_name: 'has_table_booking', data_type: 'STRING', comment: 'Yes / No' },
        { col_name: 'has_online_delivery', data_type: 'STRING', comment: 'Yes / No' },
        { col_name: 'price_range', data_type: 'INT', comment: 'Price tier 1 to 4' },
        { col_name: 'aggregate_rating', data_type: 'DOUBLE', comment: 'Numeric rating 0.0 to 5.0' },
        { col_name: 'rating_text', data_type: 'STRING', comment: 'Excellent / Very Good / Good / Average / Poor / Not Rated' },
        { col_name: 'votes', data_type: 'INT', comment: 'Total user votes' },
      ];
      return this.recordSuccess(rawSql, ['col_name', 'data_type', 'comment'], cols, started);
    }

    if (!/^SELECT\s+/i.test(cleanedSql)) {
      const err = 'Demo Mode HiveQL Simulator supports SELECT, SHOW TABLES, and DESCRIBE queries.';
      this.recordError(rawSql, err, started);
      throw new Error(err);
    }

    try {
      // Parse SQL clauses
      const selectMatch = cleanedSql.match(
        /^SELECT\s+(DISTINCT\s+)?(.+?)\s+FROM\s+([a-zA-Z0-9_.]+)(?:\s+(?:AS\s+)?(?!(?:LATERAL|WHERE|GROUP|HAVING|ORDER|LIMIT)\b)([a-zA-Z0-9_]+))?(?:\s+LATERAL\s+VIEW\s+explode\s*\(\s*split\s*\(\s*cuisines\s*,\s*['"],['"]\s*\)\s*\)\s+([a-zA-Z0-9_]+)\s+AS\s+([a-zA-Z0-9_]+))?(.*)$/i
      );

      if (!selectMatch) {
        throw new Error(
          'Unable to parse HiveQL SELECT syntax. Ensure FROM zomato_restaurants or FROM zomato_cuisines is specified.'
        );
      }

      const isDistinct = Boolean(selectMatch[1]);
      const selectClause = selectMatch[2].trim();
      const tableName = selectMatch[3].toLowerCase().split('.').pop()!;
      const hasLateralView = Boolean(selectMatch[5]);
      const lateralColAlias = selectMatch[6] || 'cuisine';
      let remainder = (selectMatch[7] || '').trim();

      let baseRows: Record<string, unknown>[];
      if (tableName === 'zomato_cuisines' || hasLateralView) {
        baseRows = buildExplodedCuisineRows(records);
        if (hasLateralView && lateralColAlias !== 'cuisine') {
          baseRows = baseRows.map((r) => ({ ...r, [lateralColAlias]: r.cuisine }));
        }
      } else if (tableName === 'zomato_restaurants') {
        baseRows = records.map((r) => ({ ...r }));
      } else {
        throw new Error(
          `Unknown table "${tableName}". Available tables in Hive schema: zomato_restaurants, zomato_cuisines.`
        );
      }

      // Extract LIMIT, ORDER BY, HAVING, GROUP BY, WHERE from remainder
      let limitVal: number | null = null;
      const limitMatch = remainder.match(/\s*LIMIT\s+(\d+)\s*$/i);
      if (limitMatch) {
        limitVal = parseInt(limitMatch[1], 10);
        remainder = remainder.slice(0, limitMatch.index).trim();
      }

      let orderByClause = '';
      const orderMatch = remainder.match(/\s*ORDER\s+BY\s+(.+)$/i);
      if (orderMatch) {
        orderByClause = orderMatch[1].trim();
        remainder = remainder.slice(0, orderMatch.index).trim();
      }

      let havingClause = '';
      const havingMatch = remainder.match(/\s*HAVING\s+(.+)$/i);
      if (havingMatch) {
        havingClause = havingMatch[1].trim();
        remainder = remainder.slice(0, havingMatch.index).trim();
      }

      let groupByCols: string[] = [];
      const groupMatch = remainder.match(/\s*GROUP\s+BY\s+(.+)$/i);
      if (groupMatch) {
        groupByCols = splitTopLevelCommas(groupMatch[1]).map((c) => c.trim());
        remainder = remainder.slice(0, groupMatch.index).trim();
      }

      let whereClause = '';
      const whereMatch = remainder.match(/^WHERE\s+(.+)$/i);
      if (whereMatch) {
        whereClause = whereMatch[1].trim();
        remainder = '';
      }

      if (remainder.length > 0) {
        throw new Error(`Unexpected clause near "${remainder}"`);
      }

      // Apply WHERE
      const filteredRows = whereClause
        ? baseRows.filter((r) => evaluateCondition(r, whereClause))
        : baseRows;

      let resultRows: Record<string, unknown>[] = [];
      let outputColumns: string[] = [];

      if (selectClause === '*') {
        outputColumns = Object.keys(baseRows[0] || {}).filter((k) => k !== 'cuisine_list');
        resultRows = filteredRows.map((r) => {
          const obj: Record<string, unknown> = {};
          outputColumns.forEach((c) => {
            obj[c] = r[c];
          });
          return obj;
        });
      } else {
        const selectSpecs = splitTopLevelCommas(selectClause).map(parseSelectExpression);
        const hasAggregates = selectSpecs.some((s) => Boolean(s.agg));
        outputColumns = selectSpecs.map((s) => s.alias);

        if (groupByCols.length > 0 || hasAggregates) {
          const groups = new Map<string, Record<string, unknown>[]>();
          if (groupByCols.length === 0) {
            groups.set('__all__', filteredRows);
          } else {
            for (const row of filteredRows) {
              const key = groupByCols.map((c) => String(getField(row, c) ?? '')).join('|||');
              const arr = groups.get(key) || [];
              arr.push(row);
              groups.set(key, arr);
            }
          }

          for (const groupRows of groups.values()) {
            const sampleRow = groupRows[0] || {};
            const outRow: Record<string, unknown> = {};
            for (const spec of selectSpecs) {
              if (spec.agg) {
                outRow[spec.alias] = computeAggregate(groupRows, spec);
              } else {
                const rawVal = getField(sampleRow, spec.col || spec.alias);
                outRow[spec.alias] =
                  spec.roundDigits !== undefined && typeof rawVal === 'number'
                    ? Math.round(rawVal * Math.pow(10, spec.roundDigits)) / Math.pow(10, spec.roundDigits)
                    : rawVal;
              }
            }
            if (!havingClause || evaluateCondition(outRow, havingClause)) {
              resultRows.push(outRow);
            }
          }
        } else {
          resultRows = filteredRows.map((r) => {
            const outRow: Record<string, unknown> = {};
            for (const spec of selectSpecs) {
              const rawVal = getField(r, spec.col || spec.alias);
              outRow[spec.alias] =
                spec.roundDigits !== undefined && typeof rawVal === 'number'
                  ? Math.round(rawVal * Math.pow(10, spec.roundDigits)) / Math.pow(10, spec.roundDigits)
                  : rawVal;
            }
            return outRow;
          });
        }
      }

      if (isDistinct) {
        const seen = new Set<string>();
        resultRows = resultRows.filter((r) => {
          const key = JSON.stringify(r);
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }

      // Apply ORDER BY
      if (orderByClause) {
        const orderSpecs = splitTopLevelCommas(orderByClause).map((item) => {
          const parts = item.trim().split(/\s+/);
          const dir = parts.length > 1 && parts[parts.length - 1].toUpperCase() === 'DESC' ? -1 : 1;
          const col =
            parts.length > 1 && ['ASC', 'DESC'].includes(parts[parts.length - 1].toUpperCase())
              ? parts.slice(0, -1).join(' ')
              : item.trim();
          return { col, dir };
        });

        resultRows.sort((a, b) => {
          for (const { col, dir } of orderSpecs) {
            const va = col in a ? a[col] : getField(a, col);
            const vb = col in b ? b[col] : getField(b, col);
            const na = Number(va);
            const nb = Number(vb);
            if (!Number.isNaN(na) && !Number.isNaN(nb) && va !== '' && vb !== '') {
              if (na !== nb) return (na - nb) * dir;
            } else {
              const sa = String(va ?? '');
              const sb = String(vb ?? '');
              if (sa !== sb) return sa.localeCompare(sb) * dir;
            }
          }
          return 0;
        });
      }

      if (limitVal !== null && limitVal >= 0) {
        resultRows = resultRows.slice(0, limitVal);
      }

      return this.recordSuccess(rawSql, outputColumns, resultRows, started);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Query execution error';
      this.recordError(rawSql, msg, started);
      throw new Error(msg);
    }
  }

  private recordSuccess(
    query: string,
    columns: string[],
    rows: Record<string, unknown>[],
    started: number
  ): HiveQueryResult {
    const executionTimeMs = Math.max(1, Math.round((performance.now() - started) * 100) / 100);
    const executedAt = new Date().toISOString();
    this.history.unshift({
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      query: query.trim(),
      rowCount: rows.length,
      executionTimeMs,
      mode: 'DEMO',
      status: 'Success',
      executedAt,
    });
    this.saveHistory();

    return {
      query: query.trim(),
      columns,
      rows,
      rowCount: rows.length,
      executionTimeMs,
      mode: 'DEMO',
      modeLabel: 'SIMULATED QUERY – DEMO MODE',
      executedAt,
      engineNotes: 'Executed on in-memory normalized dataset via HiveQL Query Simulator (Demo Mode).',
    };
  }

  private recordError(query: string, errorMessage: string, started: number) {
    const executionTimeMs = Math.max(1, Math.round((performance.now() - started) * 100) / 100);
    this.history.unshift({
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      query: query.trim(),
      rowCount: 0,
      executionTimeMs,
      mode: 'DEMO',
      status: 'Error',
      errorMessage,
      executedAt: new Date().toISOString(),
    });
    this.saveHistory();
  }
}

export const hiveSimulator = new HiveSimulator();
