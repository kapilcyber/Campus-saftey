"""PII masking utilities."""

def mask_mobile(mobile: str | None) -> str | None:
    if not mobile or len(mobile) < 4:
        return mobile
    return "*" * (len(mobile) - 4) + mobile[-4:]


def mask_gov_id(gov_id: str | None) -> str | None:
    if not gov_id or len(gov_id) < 4:
        return gov_id
    return "*" * (len(gov_id) - 4) + gov_id[-4:]


def mask_email(email: str | None) -> str | None:
    if not email or "@" not in email:
        return email
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        return f"{local[0]}*@{domain}"
    return f"{local[0]}***{local[-1]}@{domain}"
