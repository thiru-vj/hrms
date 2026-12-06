/**
 * Code generators. Run from the repo root:
 *   pnpm gen                     → interactive menu
 *   pnpm gen package <name> <preset> "<description>"
 *
 * More generators (feature, service, adapter method) arrive with the batches
 * that introduce those layers (B06+), following docs/architecture/02 §7.
 *
 * @param {import('plop').NodePlopAPI} plop
 */
export default function generators(plop) {
  plop.setGenerator('package', {
    description: 'New shared package in packages/<name> (JIT TypeScript, lint, typecheck, test)',
    prompts: [
      {
        type: 'input',
        name: 'name',
        message: 'Package folder name (kebab-case, becomes @hrms/<name>):',
        validate: (value) =>
          /^[a-z][a-z0-9-]*$/.test(value) ||
          'Use kebab-case: lowercase letters, digits and dashes.',
      },
      {
        type: 'list',
        name: 'preset',
        message: 'Platform preset:',
        choices: [
          { name: 'library: platform-neutral TS (domain, adapters, utils…)', value: 'library' },
          { name: 'react-library: React without DOM (app-core)', value: 'react-library' },
          { name: 'web-library: React + DOM (ui-web)', value: 'web-library' },
        ],
      },
      { type: 'input', name: 'description', message: 'One-line description:' },
    ],
    actions: (answers) => {
      const eslintPreset = {
        library: { importPath: '@hrms/eslint-config/library', fn: 'library' },
        'react-library': { importPath: '@hrms/eslint-config/react', fn: 'reactLibrary' },
        'web-library': { importPath: '@hrms/eslint-config/react', fn: 'webLibrary' },
      }[answers?.preset ?? 'library'];
      const dest = 'packages/{{kebabCase name}}';
      const data = { eslint: eslintPreset };
      return [
        {
          type: 'add',
          path: `${dest}/package.json`,
          templateFile: 'templates/package/package.json.hbs',
          data,
        },
        {
          type: 'add',
          path: `${dest}/tsconfig.json`,
          templateFile: 'templates/package/tsconfig.json.hbs',
          data,
        },
        {
          type: 'add',
          path: `${dest}/eslint.config.js`,
          templateFile: 'templates/package/eslint.config.js.hbs',
          data,
        },
        {
          type: 'add',
          path: `${dest}/vitest.config.ts`,
          templateFile: 'templates/package/vitest.config.ts.hbs',
          data,
        },
        {
          type: 'add',
          path: `${dest}/src/index.ts`,
          templateFile: 'templates/package/index.ts.hbs',
          data,
        },
        {
          type: 'add',
          path: `${dest}/README.md`,
          templateFile: 'templates/package/README.md.hbs',
          data,
        },
        'Next: run `pnpm install` from the repo root to link the new package.',
      ];
    },
  });
}
