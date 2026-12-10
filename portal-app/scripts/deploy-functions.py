#!/usr/bin/env python3
"""Deploys server functions to a Supabase project through the management API (no CLI needed).

  python3 scripts/deploy-functions.py invite-member accept-invite password-reset      # to TEST
  python3 scripts/deploy-functions.py --live invite-member                            # to live, on purpose

Without SUPABASE_PROJECT_REF it targets the TEST project; live needs --live. Each function is sent with
its own folder and supabase/functions/_shared, and with JWT checking on (as the CLI does by default).
"""
import json, os, sys, urllib.request, urllib.error, uuid

LIVE, TEST = 'cmyikhmuqnezwxblrxuo', 'gyowyhdjqmizuhuqjlbg'
flags = {a for a in sys.argv[1:] if a.startswith('--')}
names = [a for a in sys.argv[1:] if not a.startswith('--')]
ref = os.environ.get('SUPABASE_PROJECT_REF') or (LIVE if '--live' in flags else TEST)
if ref == LIVE and '--live' not in flags:
    sys.exit('deploy-functions: that is the live project; add --live if you mean it.')
token = os.environ.get('SUPABASE_ACCESS_TOKEN', 'proxy-injected')
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'supabase', 'functions')

def files_for(name):
    out = []
    for folder in (name, '_shared'):
        for f in sorted(os.listdir(os.path.join(root, folder))):
            if f.endswith('.ts') and not f.endswith('.test.ts'):
                out.append((f'{folder}/{f}', open(os.path.join(root, folder, f), 'rb').read()))
    return out

for name in names:
    meta = {'name': name, 'entrypoint_path': f'{name}/index.ts', 'verify_jwt': '--no-verify-jwt' not in flags}
    b = uuid.uuid4().hex
    parts = [f'--{b}\r\nContent-Disposition: form-data; name="metadata"\r\nContent-Type: application/json\r\n\r\n{json.dumps(meta)}\r\n'.encode()]
    for path, data in files_for(name):
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="{path}"\r\nContent-Type: application/typescript\r\n\r\n'.encode() + data + b'\r\n')
    parts.append(f'--{b}--\r\n'.encode())
    r = urllib.request.Request(f'https://api.supabase.com/v1/projects/{ref}/functions/deploy?slug={name}', data=b''.join(parts), method='POST',
                               headers={'Authorization': f'Bearer {token}', 'Content-Type': f'multipart/form-data; boundary={b}'})
    try:
        d = json.loads(urllib.request.urlopen(r).read())
        print('deployed', name, 'version', d.get('version'), 'on', 'LIVE' if ref == LIVE else ref)
    except urllib.error.HTTPError as e:
        sys.exit(f'deploy-functions: {name}: {e.code} {e.read().decode()[:400]}')
