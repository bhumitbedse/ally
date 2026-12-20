import * as babelGenerator from '@babel/generator';
import { parse } from '@babel/parser';
import * as babelTraverse from '@babel/traverse';
import * as t from '@babel/types';

type JsxVisitor = { JSXOpeningElement: (path: { node: t.JSXOpeningElement }) => void };
type GenerateResult = { code: string; map: unknown };

const generate = (
  babelGenerator as unknown as {
    default: (
      ast: t.Node,
      opts: { sourceMaps: boolean; sourceFileName: string },
      code: string,
    ) => GenerateResult;
  }
).default;
const traverse = (
  babelTraverse as unknown as { default: (ast: t.Node, visitor: JsxVisitor) => void }
).default;

export interface AllyViteOptions {
  ingestKey?: string;
  apiUrl?: string;
  sdkUrl?: string;
}

export interface HtmlTagDescriptor {
  tag: string;
  attrs?: Record<string, string | boolean | undefined>;
  children?: string;
  injectTo?: 'head-prepend' | 'head' | 'body-prepend' | 'body';
}

export interface AllyVitePlugin {
  name: string;
  apply: 'serve';
  enforce: 'pre';
  transform(
    code: string,
    id: string,
  ): { code: string; map: unknown } | null;
  transformIndexHtml(html: string): { html: string; tags: HtmlTagDescriptor[] };
}

function sourcePathFromId(id: string): string {
  const clean = id.split('?')[0]!.replaceAll('\\', '/');
  const cwd = process.cwd().replaceAll('\\', '/').replace(/\/$/, '');
  return clean.startsWith(`${cwd}/`) ? clean.slice(cwd.length + 1) : clean;
}

function addSourceAttribute(node: t.JSXOpeningElement, file: string): void {
  if (
    node.attributes.some(
      (attr) =>
        t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && attr.name.name === 'data-ally-source',
    )
  ) {
    return;
  }
  if (!node.loc) return;
  const value = `${file}:${node.loc.start.line}:${node.loc.start.column + 1}`;
  node.attributes.push(
    t.jsxAttribute(t.jsxIdentifier('data-ally-source'), t.stringLiteral(value)),
  );
}

export default function ally(options: AllyViteOptions = {}): AllyVitePlugin {
  return {
    name: 'ally-a11y',
    apply: 'serve',
    enforce: 'pre',
    transform(code, id) {
      const filename = id.split('?')[0]!;
      if (!/\.[jt]sx$/.test(filename) || filename.includes('node_modules')) return null;

      let ast: ReturnType<typeof parse>;
      try {
        ast = parse(code, {
          sourceType: 'unambiguous',
          sourceFilename: filename,
          plugins: ['jsx', 'typescript'],
        });
      } catch {
        return null;
      }

      const file = sourcePathFromId(filename);
      traverse(ast, {
        JSXOpeningElement(path) {
          addSourceAttribute(path.node, file);
        },
      });

      const output = generate(ast, { sourceMaps: true, sourceFileName: filename }, code);
      return { code: output.code, map: output.map };
    },
    transformIndexHtml(html) {
      const tags: HtmlTagDescriptor[] = [];
      if (options.ingestKey) {
        const apiUrl = (options.apiUrl ?? 'http://localhost:3001').replace(/\/$/, '');
        const sdkUrl = options.sdkUrl ?? `${apiUrl}/sdk.js`;
        tags.push({
          tag: 'script',
          attrs: {
            src: sdkUrl,
            'data-ally-key': options.ingestKey,
            'data-ally-api': apiUrl,
          },
          injectTo: 'head',
        });
      }
      return { html, tags };
    },
  };
}
