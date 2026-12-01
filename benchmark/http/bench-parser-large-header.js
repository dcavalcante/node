'use strict';

// Parses a request carrying one large header value that arrives in many
// fragments, as a peer sending it in small TCP segments would deliver it.
// Exercises StringPtr's accumulation of a header value across reads.

const common = require('../common');

const bench = common.createBenchmark(main, {
  size: [16 * 1024, 64 * 1024, 256 * 1024],
  frag: [64, 1024],
  n: [30],
}, {
  flags: ['--expose-internals', '--no-warnings'],
});

function main({ size, frag, n }) {
  const { HTTPParser } = common.binding('http_parser');
  const REQUEST = HTTPParser.REQUEST;
  const kOnHeadersComplete = HTTPParser.kOnHeadersComplete | 0;
  const maxHeaderSize = size * 2;

  const header = Buffer.from(
    `GET / HTTP/1.1\r\nX-Large: ${'a'.repeat(size)}\r\n\r\n`);
  // Copy each fragment so consecutive fragments are never adjacent in memory,
  // like separate socket reads.
  const fragments = [];
  for (let i = 0; i < header.length; i += frag) {
    fragments.push(Buffer.from(header.subarray(i, i + frag)));
  }

  const parser = new HTTPParser();
  parser.initialize(REQUEST, {}, maxHeaderSize);
  parser[kOnHeadersComplete] = function() { };

  bench.start();
  for (let i = 0; i < n; i++) {
    for (const fragment of fragments) {
      parser.execute(fragment, 0, fragment.length);
    }
    parser.initialize(REQUEST, {}, maxHeaderSize);
  }
  bench.end(n);
}
