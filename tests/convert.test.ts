import { describe, expect, it } from 'vitest';
import {
  csvToBlob,
  escapeCsvField,
  isSupportedFile,
  parseJsonInput,
  sanitizeFileName,
  suggestFileName,
  tableToCsv,
  toTable,
  type ParseSuccess,
  type TableOptions,
} from '../utils/convert';

const plain: TableOptions = { flatten: false, protectFormulas: false };

function parse(text: string): ParseSuccess {
  const result = parseJsonInput(text);
  if (!result.ok) throw new Error(result.error);
  return result;
}

function csv(text: string, options: Partial<TableOptions> = {}, delimiter: 'comma' | 'semicolon' | 'tab' | 'pipe' = 'comma') {
  return tableToCsv(toTable(parse(text).records, { ...plain, ...options }), delimiter);
}

describe('parseJsonInput', () => {
  it('lee un array de objetos', () => {
    const r = parse('[{"a":1},{"a":2}]');
    expect(r.records).toHaveLength(2);
    expect(r.notices).toEqual([]);
  });

  it('ignora el BOM y los espacios', () => {
    expect(parse('﻿  [{"a":1}]  \n').records).toHaveLength(1);
  });

  it('rechaza vacío, array vacío y valores sueltos', () => {
    expect(parseJsonInput('   ')).toMatchObject({ ok: false, error: 'El contenido está vacío' });
    expect(parseJsonInput('[]')).toMatchObject({ ok: false, error: 'El array JSON está vacío' });
    expect(parseJsonInput('42')).toMatchObject({ ok: false });
    expect(parseJsonInput('"hola"')).toMatchObject({ ok: false });
    expect(parseJsonInput('null')).toMatchObject({ ok: false });
  });

  it('informa JSON inválido', () => {
    const r = parseJsonInput('[{"a":1,}]');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/^JSON inválido:/);
  });

  it('envuelve elementos que no son objetos en la columna "value" (antes lanzaba una excepción con null)', () => {
    const r = parse('[{"a":1}, null, "texto", 3]');
    expect(r.records).toHaveLength(4);
    expect(r.notices[0]).toContain('3 elementos no eran objetos');
    expect(toTable(r.records, plain).columns).toEqual(['a', 'value']);
  });

  it('usa la única lista de objetos de una respuesta de API', () => {
    const r = parse('{"total":2,"data":[{"id":1},{"id":2}]}');
    expect(r.records).toEqual([{ id: 1 }, { id: 2 }]);
    expect(r.notices[0]).toContain('"data"');
    expect(r.notices[0]).toContain('omitieron');
  });

  it('convierte un objeto suelto en una fila', () => {
    const r = parse('{"a":1,"b":{"c":2}}');
    expect(r.records).toHaveLength(1);
    expect(r.notices[0]).toContain('1 fila');
  });

  it('con varias listas no adivina: una sola fila', () => {
    expect(parse('{"a":[{"x":1}],"b":[{"y":2}]}').records).toHaveLength(1);
  });

  it('detecta JSON Lines', () => {
    const r = parse('{"a":1}\n{"a":2}\r\n\n{"a":3}\n');
    expect(r.records).toHaveLength(3);
    expect(r.notices[0]).toContain('JSON Lines');
  });

  it('un JSON Lines con una línea rota es un error', () => {
    expect(parseJsonInput('{"a":1}\n{"a":')).toMatchObject({ ok: false });
  });
});

describe('toTable / tableToCsv', () => {
  it('reproduce el formato de la versión anterior para objetos anidados', () => {
    const out = csv('[{"origin":{"url":"https://example.com"},"store":{"countryCode":"BR","extra":{"currency":"BRL"}}}]');
    expect(out).toBe(
      'origin,store\n' +
        '"{""url"":""https://example.com""}","{""countryCode"":""BR"",""extra"":{""currency"":""BRL""}}"\n',
    );
  });

  it('une las claves de todos los registros en orden de aparición', () => {
    expect(csv('[{"a":1},{"b":2},{"a":3,"c":4}]')).toBe('a,b,c\n1,,\n,2,\n3,,4\n');
  });

  it('escapa comas, comillas y saltos de línea (incluido \\r)', () => {
    const out = csv('[{"t":"a,b","q":"di \\"hola\\"","n":"l1\\nl2","r":"x\\ry"}]');
    expect(out).toBe('t,q,n,r\n"a,b","di ""hola""","l1\nl2","x\ry"\n');
  });

  it('escapa también los encabezados (antes no se escapaban)', () => {
    expect(csv('[{"a,b":1,"c\\"d":2}]')).toBe('"a,b","c""d"\n1,2\n');
  });

  it('null y undefined quedan vacíos; false y 0 se conservan', () => {
    expect(csv('[{"a":null,"b":false,"c":0,"d":""}, {"a":1}]')).toBe('a,b,c,d\n,false,0,\n1,,,\n');
  });

  it('serializa arrays como JSON', () => {
    expect(csv('[{"tags":["x","y"]}]')).toBe('tags\n"[""x"",""y""]"\n');
  });

  it('una sola columna vacía se entrecomilla para no perder la fila', () => {
    expect(csv('[{"a":""},{"a":"x"}]')).toBe('a\n""\nx\n');
  });

  it('respeta el delimitador elegido', () => {
    expect(csv('[{"a":"1;2","b":"3"}]', {}, 'semicolon')).toBe('a;b\n"1;2";3\n');
    expect(csv('[{"a":"1,2","b":"3"}]', {}, 'semicolon')).toBe('a;b\n1,2;3\n');
    expect(csv('[{"a":"x","b":"y"}]', {}, 'tab')).toBe('a\tb\nx\ty\n');
    expect(csv('[{"a":"x|y","b":"z"}]', {}, 'pipe')).toBe('a|b\n"x|y"|z\n');
  });

  it('mantiene tildes, ñ y emojis', () => {
    expect(csv('[{"nombre":"Peña ✓ 🍪"}]')).toBe('nombre\nPeña ✓ 🍪\n');
  });

  it('no se rompe con la clave __proto__', () => {
    const out = csv('[{"__proto__":"x","a":1},{"a":2}]');
    expect(out).toBe('__proto__,a\nx,1\n,2\n');
  });
});

describe('aplanado', () => {
  it('convierte objetos anidados en columnas con punto', () => {
    const out = csv('[{"id":1,"user":{"name":"Ana","geo":{"lat":1.5}}}]', { flatten: true });
    expect(out).toBe('id,user.name,user.geo.lat\n1,Ana,1.5\n');
  });

  it('produce el ejemplo aplanado del README', () => {
    const input = '[{"origin":{"url":"https://example.com"},"store":{"countryCode":"BR","extra":{"currency":"BRL"}}},{"origin":{"url":"https://another.com"},"store":{"countryCode":"US","extra":{"currency":"USD"}}}]';
    expect(csv(input, { flatten: true })).toBe(
      'origin.url,store.countryCode,store.extra.currency\nhttps://example.com,BR,BRL\nhttps://another.com,US,USD\n',
    );
  });

  it('deja arrays y objetos vacíos como JSON', () => {
    expect(csv('[{"a":[1,2],"b":{}}]', { flatten: true })).toBe('a,b\n"[1,2]",{}\n');
  });

  it('une columnas aplanadas entre registros distintos', () => {
    expect(csv('[{"a":{"x":1}},{"a":{"y":2}}]', { flatten: true })).toBe('a.x,a.y\n1,\n,2\n');
  });
});

describe('protección de fórmulas', () => {
  it('prefija solo textos peligrosos, no números', () => {
    const out = csv('[{"a":"=1+1","b":"+54 11","c":"-x","d":"@usuario","e":-5,"f":"normal"}]', { protectFormulas: true });
    expect(out).toBe("a,b,c,d,e,f\n'=1+1,'+54 11,'-x,'@usuario,-5,normal\n");
  });

  it('también protege los encabezados', () => {
    expect(csv('[{"=cmd":1}]', { protectFormulas: true }).split('\n')[0]).toBe("'=cmd");
  });

  it('está desactivada por defecto y no toca los datos', () => {
    expect(csv('[{"a":"=1+1"}]')).toBe('a\n=1+1\n');
  });
});

describe('archivos', () => {
  it('sanitiza el nombre y asegura .csv', () => {
    expect(sanitizeFileName('reporte')).toBe('reporte.csv');
    expect(sanitizeFileName('reporte.CSV')).toBe('reporte.CSV'.replace('.CSV', '.csv'));
    expect(sanitizeFileName('a/b:c*d?.csv')).toBe('a_b_c_d_.csv');
    expect(sanitizeFileName('  ')).toBe('output.csv');
    expect(sanitizeFileName('.csv')).toBe('output.csv');
    expect(sanitizeFileName('nombre...')).toBe('nombre.csv');
  });

  it('sugiere el nombre a partir del archivo, sin importar mayúsculas', () => {
    expect(suggestFileName('datos.json')).toBe('datos.csv');
    expect(suggestFileName('DATOS.JSON')).toBe('DATOS.csv');
    expect(suggestFileName('log.ndjson')).toBe('log.csv');
    expect(suggestFileName('mi.json.backup.json')).toBe('mi.json.backup.csv');
  });

  it('acepta .json en cualquier capitalización (antes solo ".json")', () => {
    expect(isSupportedFile({ name: 'A.JSON', type: '' })).toBe(true);
    expect(isSupportedFile({ name: 'x.jsonl', type: '' })).toBe(true);
    expect(isSupportedFile({ name: 'x', type: 'application/json' })).toBe(true);
    expect(isSupportedFile({ name: 'foto.png', type: 'image/png' })).toBe(false);
  });

  it('agrega el BOM UTF-8 solo si se pide', async () => {
    const withBom = new Uint8Array(await csvToBlob('a\n', true).arrayBuffer());
    expect([...withBom.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const without = new Uint8Array(await csvToBlob('a\n', false).arrayBuffer());
    expect([...without]).toEqual([0x61, 0x0a]);
  });

  it('escapeCsvField no entrecomilla de más', () => {
    expect(escapeCsvField('simple', ',')).toBe('simple');
    expect(escapeCsvField('con espacio', ',')).toBe('con espacio');
  });
});
