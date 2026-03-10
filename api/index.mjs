import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { handleApiWebRequest } = require('./_lib/api-handler.cjs');

export default {
  async fetch(request) {
    return handleApiWebRequest(request);
  }
};
