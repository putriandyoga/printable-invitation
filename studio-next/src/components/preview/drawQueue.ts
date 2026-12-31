// The small previews (the piece list's thumbnails and the theme gallery's cards) are drawn one at
// a time, in the order they ask, so opening a tab or scrolling a gallery never stalls the page.
// A queued drawing waits at most this long for its fonts and images, so one slow drawing holds
// up the rest only briefly (it is drawn with the fallback meanwhile).
export const QUEUED_CAP_MS = 4000;

let queue: Promise<unknown> = Promise.resolve();

export function enqueueDrawing<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
}
