#!/usr/bin/env bash
# Signs an APK with the key made from SIGNING_SECRET, checks the result, and leaves no key behind.
#   SIGNING_SECRET=... scripts/sign.sh unsigned.apk signed.apk
# Prints only the certificate's fingerprint, which is public: every APK carries it.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
trap 'echo "::error::Signing stopped at line $LINENO of scripts/sign.sh."' ERR
tools=$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)

# The library is fetched before the secret is handed to anything.
secret=${SIGNING_SECRET:-}
unset SIGNING_SECRET
python3 -m venv "$work/venv"
"$work/venv/bin/pip" install -q --disable-pip-version-check --only-binary :all: --require-hashes -r "$here/signing-requirements.txt"

KEYSTORE_PASSWORD=$(openssl rand -hex 24)
export KEYSTORE_PASSWORD
SIGNING_SECRET=$secret "$work/venv/bin/python" "$here/signing_key.py" "$work/key.p12"
unset secret

"${tools}zipalign" -f -P 16 4 "$1" "$work/aligned.apk"
"${tools}apksigner" sign --ks "$work/key.p12" --ks-type PKCS12 --ks-key-alias covered --ks-pass env:KEYSTORE_PASSWORD --out "$2" "$work/aligned.apk"
rm -f "$2.idsig"
chmod 644 "$2"
"${tools}apksigner" verify --verbose --print-certs "$2" | tee "$work/verify.txt" | grep -E 'Verified using v[23]|certificate SHA-256'
grep -qE '^Verified using v2 .*: true' "$work/verify.txt"

expected="$here/../signing-certificate.sha256"
if [ -z "${REHEARSAL:-}" ] && [ -f "$expected" ] && ! grep -q "$(tr -d '[:space:]' < "$expected")" "$work/verify.txt"; then
  rm -f "$2"
  echo "::error::SIGNING_SECRET is not the one earlier releases were signed with. Phones would refuse this update."
  exit 1
fi
