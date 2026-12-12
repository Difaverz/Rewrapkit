/**
 * Slide conditions: a small, safe formula language (no eval).
 * {name} variables, numbers, "text", + - * / %, < <= > >= == !=, && || !, ( ).
 * Variables that look like numbers ("1,648.55", "€12", "30%") are numbers.
 */
export type FormulaValue = number | string | boolean;

type Token = { type: 'num' | 'str' | 'var' | 'op'; value: string };

const operators = ['<=', '>=', '==', '!=', '&&', '||', '<', '>', '+', '-', '*', '/', '%', '!', '(', ')', '='];

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    if (/\s/.test(char)) { i++; continue; }
    const number = /^\d+(?:\.\d+)?/.exec(source.slice(i)) ?? /^\.\d+/.exec(source.slice(i));
    if (number) { tokens.push({ type: 'num', value: number[0] }); i += number[0].length; continue; }
    if (char === '{') {
      const end = source.indexOf('}', i);
      if (end < 0) throw new Error('Missing }');
      tokens.push({ type: 'var', value: source.slice(i + 1, end).trim() });
      i = end + 1;
      continue;
    }
    if (char === '"' || char === "'") {
      const end = source.indexOf(char, i + 1);
      if (end < 0) throw new Error('Missing quote');
      tokens.push({ type: 'str', value: source.slice(i + 1, end) });
      i = end + 1;
      continue;
    }
    const op = operators.find((candidate) => source.startsWith(candidate, i));
    if (!op) throw new Error(`Unexpected "${char}"`);
    tokens.push({ type: 'op', value: op === '=' ? '==' : op });
    i += op.length;
  }
  return tokens;
}

function asNumberLike(value: string): FormulaValue {
  const cleaned = value.replace(/[\s,€$%]/g, '');
  return cleaned !== '' && /^-?\d*\.?\d+$/.test(cleaned) ? Number(cleaned) : value;
}

const truthy = (value: FormulaValue) => typeof value === 'string' ? value !== '' : Boolean(value);
const num = (value: FormulaValue) => typeof value === 'number' ? value : typeof value === 'boolean' ? Number(value) : Number.NaN;

const levels: string[][] = [['||'], ['&&'], ['==', '!='], ['<', '<=', '>', '>='], ['+', '-'], ['*', '/', '%']];

/** Evaluate a formula. Throws an Error with a short message when it cannot be read. */
export function evaluateFormula(source: string, vars: Record<string, string>): FormulaValue {
  const tokens = tokenize(source);
  let position = 0;
  const peek = () => tokens[position];

  function unary(): FormulaValue {
    const token = tokens[position++];
    if (!token) throw new Error('Unfinished formula');
    if (token.type === 'num') return Number(token.value);
    if (token.type === 'str') return token.value;
    if (token.type === 'var') {
      if (!(token.value in vars)) throw new Error(`Unknown value {${token.value}}`);
      return asNumberLike(vars[token.value]);
    }
    if (token.value === '!') return !truthy(unary());
    if (token.value === '-') return -num(unary());
    if (token.value === '(') {
      const inner = binary(0);
      if (peek()?.value !== ')') throw new Error('Missing )');
      position++;
      return inner;
    }
    throw new Error(`Unexpected "${token.value}"`);
  }

  function binary(level: number): FormulaValue {
    if (level === levels.length) return unary();
    let left = binary(level + 1);
    while (peek()?.type === 'op' && levels[level].includes(peek().value)) {
      const op = tokens[position++].value;
      const right = binary(level + 1);
      left = apply(op, left, right);
    }
    return left;
  }

  const result = binary(0);
  if (position < tokens.length) throw new Error(`Unexpected "${tokens[position].value}"`);
  return result;
}

function apply(op: string, a: FormulaValue, b: FormulaValue): FormulaValue {
  switch (op) {
    case '||': return truthy(a) || truthy(b);
    case '&&': return truthy(a) && truthy(b);
    case '==': return typeof a === typeof b ? a === b : String(a) === String(b);
    case '!=': return typeof a === typeof b ? a !== b : String(a) !== String(b);
    case '+': return typeof a === 'string' || typeof b === 'string' ? `${a}${b}` : num(a) + num(b);
    case '-': return num(a) - num(b);
    case '*': return num(a) * num(b);
    case '/': return num(a) / num(b);
    case '%': return num(a) % num(b);
    default: {
      const [x, y] = typeof a === 'string' && typeof b === 'string' ? [a, b] : [num(a), num(b)];
      return op === '<' ? x < y : op === '<=' ? x <= y : op === '>' ? x > y : x >= y;
    }
  }
}

/** True when the slide should show. A formula that cannot be read shows the slide (never hide by mistake). */
export function formulaShows(source: string, vars: Record<string, string>): boolean {
  try { return truthy(evaluateFormula(source, vars)); } catch { return true; }
}

export { truthy as formulaTruthy };
