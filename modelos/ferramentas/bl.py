import socket, json, sys
def run(code, timeout=300):
    s = socket.create_connection(("127.0.0.1", 9876), timeout=timeout)
    s.sendall(json.dumps({"type": "execute", "code": code, "strict_json": False}).encode() + b"\0")
    buf = b""
    while b"\0" not in buf:
        d = s.recv(65536)
        if not d: break
        buf += d
    return json.loads(buf.split(b"\0")[0])
if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8"); print(json.dumps(run(open(sys.argv[1],encoding="utf-8").read()), indent=1, ensure_ascii=False)[:5000])
