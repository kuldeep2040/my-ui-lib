/**
 * Scaffold a new component:  npm run new:component Tooltip
 *
 * Creates src/components/<Name>/{<Name>.tsx, <Name>.css, index.ts} and appends
 * the re-export to src/index.ts. Nothing else needs touching — tsup discovers
 * the entry by glob and package.json routes it through a wildcard export — so
 * the cost of component number fifty equals the cost of component number three.
 */
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const raw = process.argv[2];
if (!raw) {
  console.error(
    'Usage: npm run new:component <Name>\nExample: npm run new:component Tooltip',
  );
  process.exit(1);
}

// PascalCase is required: the folder name becomes the component name, the CSS
// filename, and (lowercased) the public import subpath.
const name = raw[0].toUpperCase() + raw.slice(1);
if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
  console.error(
    `Invalid name "${raw}". Use PascalCase letters and digits only, e.g. Tooltip.`,
  );
  process.exit(1);
}

const dir = join(ROOT, 'src/components', name);
if (existsSync(dir)) {
  console.error(`src/components/${name} already exists.`);
  process.exit(1);
}

const kebab = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const block = `uilib-${kebab}`;

const tsx = `import React from 'react';
import { variants } from '../../utils/variants';

const ${name.toLowerCase()}Class = variants({
  base: '${block}',
  variants: {
    size: {
      sm: '${block}--sm',
      md: '${block}--md',
    },
  },
  defaults: { size: 'md' },
});

export type ${name}Size = 'sm' | 'md';

export interface ${name}Props extends React.HTMLAttributes<HTMLDivElement> {
  size?: ${name}Size;
}

export const ${name} = React.forwardRef<HTMLDivElement, ${name}Props>(
  function ${name}({ size, className, children, ...rest }, ref) {
    return (
      <div ref={ref} className={${name.toLowerCase()}Class({ size, className })} {...rest}>
        {children}
      </div>
    );
  },
);
`;

const css = `/* ${name} — consume tokens from src/tokens.css; define no raw colours here. */
.${block} {
  color: var(--uilib-text);
}

.${block}--sm {
  padding: 4px 8px;
}
.${block}--md {
  padding: 8px 16px;
}
`;

const index = `export { ${name} } from './${name}';
export type { ${name}Props, ${name}Size } from './${name}';
`;

mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, `${name}.tsx`), tsx, 'utf8');
writeFileSync(join(dir, `${name}.css`), css, 'utf8');
writeFileSync(join(dir, 'index.ts'), index, 'utf8');

// Append to the public barrel, above the shared-helpers section so the
// component exports stay grouped together.
const barrelPath = join(ROOT, 'src/index.ts');
const barrel = readFileSync(barrelPath, 'utf8');
const addition = `export { ${name} } from './components/${name}';\nexport type { ${name}Props, ${name}Size } from './components/${name}';\n\n`;
const marker = '// Shared helpers';

writeFileSync(
  barrelPath,
  barrel.includes(marker)
    ? barrel.replace(marker, addition + marker)
    : barrel + '\n' + addition,
  'utf8',
);

console.log(`Created src/components/${name}/`);
console.log(`  ${name}.tsx, ${name}.css, index.ts`);
console.log(`Exported from src/index.ts`);
console.log(`\nAfter \`npm run build\` consumers can use either:`);
console.log(`  import { ${name} } from 'my-ui-lib';`);
console.log(`  import { ${name} } from 'my-ui-lib/${name.toLowerCase()}';`);
