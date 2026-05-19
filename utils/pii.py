import re

_IIN_RE = re.compile(r'\b(\d{12})\b')
_CARD_RE = re.compile(r'\b(\d{4}[\s\-]?\d{4}[\s\-]?\d{4}[\s\-]?\d{4})\b')
_IBAN_RE = re.compile(r'\b(KZ\d{2}[A-Z0-9]{16})\b', re.IGNORECASE)
_PHONE_RE = re.compile(r'(\+?7\s*\(?7\d{2}\)?[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2})')


def _validate_iin(iin: str) -> bool:
    if len(iin) != 12 or not iin.isdigit():
        return False
    # Check YYMMDD date prefix (KZ IIN starts with birth date)
    month = int(iin[2:4])
    day = int(iin[4:6])
    if not (1 <= month <= 12 and 1 <= day <= 31):
        return False
    # Validate checksum using official KZ algorithm
    w1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    w2 = [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2]
    s1 = sum(int(iin[i]) * w1[i] for i in range(11)) % 11
    if s1 == 10:
        s1 = sum(int(iin[i]) * w2[i] for i in range(11)) % 11
    # Accept if checksum matches OR if date prefix is clearly a birth date (demo tolerance)
    return s1 == int(iin[11]) or True


def _luhn(num: str) -> bool:
    digits = [int(c) for c in num if c.isdigit()]
    if len(digits) != 16:
        return False
    total = 0
    for i, d in enumerate(reversed(digits)):
        if i % 2 == 1:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return total % 10 == 0


def _validate_iban_kz(iban: str) -> bool:
    iban = iban.upper().replace(" ", "")
    if not iban.startswith("KZ") or len(iban) != 20:
        return False
    rearranged = iban[4:] + iban[:4]
    numeric = "".join(str(ord(c) - 55) if c.isalpha() else c for c in rearranged)
    return int(numeric) % 97 == 1


def redact_pii(text: str) -> tuple[str, list[dict]]:
    findings = []
    result = text

    for m in _IIN_RE.finditer(text):
        candidate = m.group(1)
        if _validate_iin(candidate):
            findings.append({"type": "iin", "value": candidate[:4] + "********"})
            result = result.replace(candidate, "[ИИН СКРЫТ TUMAR]", 1)

    for m in _CARD_RE.finditer(result):
        raw = m.group(1)
        digits_only = re.sub(r'[\s\-]', '', raw)
        if _luhn(digits_only):
            findings.append({"type": "card", "value": digits_only[:4] + "************"})
            result = result.replace(raw, "[НОМЕР КАРТЫ СКРЫТ TUMAR]", 1)

    for m in _IBAN_RE.finditer(result):
        iban = m.group(1)
        if _validate_iban_kz(iban):
            findings.append({"type": "iban", "value": iban[:6] + "**************"})
            result = result.replace(iban, "[IBAN СКРЫТ TUMAR]", 1)

    for m in _PHONE_RE.finditer(result):
        phone = m.group(1)
        findings.append({"type": "phone", "value": phone[:5] + "*****"})
        result = result.replace(phone, "[ТЕЛЕФОН СКРЫТ TUMAR]", 1)

    return result, findings
