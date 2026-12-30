"""Makes the app's signing key from one secret, the same key every time.

Android accepts an update only when it is signed with the same key and certificate as before.
Rather than a key file to store and back up, the key is worked out from SIGNING_SECRET, a long
random password that lives in GitHub Actions secrets and in the owner's password manager.
Changing anything in here changes the key, and phones would refuse the next update.

Used by scripts/sign.sh, which gives the key file a one-time password and deletes it afterwards.
"""
import datetime
import os
import sys

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
from cryptography.hazmat.primitives.serialization import pkcs12

P256_ORDER = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551


def make(secret: str) -> tuple[ec.EllipticCurvePrivateKey, x509.Certificate]:
    if len(secret) < 24:
        raise SystemExit("SIGNING_SECRET is missing or shorter than 24 characters. Set it in the repository's Actions secrets.")
    # The certificate is public, so guessing the secret has to stay slow.
    seed = Scrypt(salt=b"com.amasekolab.warranties signing key v1", length=48, n=2**17, r=8, p=1).derive(secret.encode())
    key = ec.derive_private_key(int.from_bytes(seed, "big") % (P256_ORDER - 1) + 1, ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "Covered")])
    certificate = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(key.public_key())
        .serial_number(1)
        .not_valid_before(datetime.datetime(2026, 1, 1))
        .not_valid_after(datetime.datetime(2076, 1, 1))
        .sign(key, hashes.SHA256(), ecdsa_deterministic=True)
    )
    return key, certificate


if __name__ == "__main__":
    key, certificate = make(os.environ["SIGNING_SECRET"].strip())
    password = os.environ["KEYSTORE_PASSWORD"].encode()
    with open(sys.argv[1], "wb") as out:
        out.write(pkcs12.serialize_key_and_certificates(b"covered", key, certificate, None, serialization.BestAvailableEncryption(password)))
    print("Certificate SHA-256:", certificate.fingerprint(hashes.SHA256()).hex())
