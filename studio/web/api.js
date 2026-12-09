async function call(method, path, body, file) {
  const init = { method, headers: {} };
  if (file) {
    init.headers["Content-Type"] = file.type || "application/octet-stream";
    init.body = file;
  } else if (body !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(path, init);
  } catch {
    throw new Error("Can't reach the studio. Check that it is still running.");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* no JSON body */
  }
  if (!res.ok) throw new Error((data && data.error) || `Something went wrong (${res.status})`);
  return data;
}

export const api = {
  get: (path) => call("GET", path),
  post: (path, body = {}) => call("POST", path, body),
  put: (path, body) => call("PUT", path, body),
  // raw bytes of a File or Blob
  upload: (path, file) => call("POST", path, undefined, file),
};
