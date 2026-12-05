/**
 * Conventional commits, e.g.
 *   feat(leave): add half-day preview
 *   fix(adapter-mock): release reservation on cancel
 *   chore(repo): bootstrap monorepo (B01)
 * @type {import('@commitlint/types').UserConfig}
 */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
  },
};
