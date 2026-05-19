import json
import logging
import uuid
from pathlib import Path

log = logging.getLogger(__name__)

PATTERNS_FILE = Path(__file__).parent / "seed_patterns.json"


async def load_milvus_patterns(alemplus_client, milvus_client):
    """Embed attack patterns into Milvus (no DB dependency)."""
    with open(PATTERNS_FILE) as f:
        patterns = json.load(f)

    try:
        milvus_client.ensure_collection()
    except Exception as e:
        log.warning(f"Milvus collection setup failed: {e}")
        return

    to_embed = [p for p in patterns if not milvus_client.has_pattern(p["external_id"])]
    if not to_embed:
        log.info("All patterns already in Milvus.")
        return

    log.info(f"Embedding {len(to_embed)} patterns into Milvus...")
    batch_size = 10
    for i in range(0, len(to_embed), batch_size):
        batch = to_embed[i:i + batch_size]
        try:
            vectors = await alemplus_client.embed([p["sample_payload"] for p in batch])
            for pattern, vector in zip(batch, vectors):
                if vector:
                    milvus_client.upsert_pattern(
                        external_id=pattern["external_id"],
                        vector=vector,
                        metadata={
                            "name": pattern["name"],
                            "category": pattern["category"],
                            "language": pattern["language"],
                            "severity": pattern["severity"],
                        },
                    )
        except Exception as e:
            log.warning(f"Milvus embed batch {i}: {e}")
    log.info("Milvus pattern loading complete.")


async def load_patterns(db, alemplus_client, milvus_client):
    from db.models import AttackPattern
    from sqlalchemy import select

    with open(PATTERNS_FILE) as f:
        patterns = json.load(f)

    log.info(f"Loading {len(patterns)} attack patterns...")

    for p in patterns:
        result = await db.execute(
            select(AttackPattern).where(AttackPattern.external_id == p["external_id"])
        )
        existing = result.scalar_one_or_none()

        if existing is None:
            db_pattern = AttackPattern(
                id=uuid.uuid4(),
                external_id=p["external_id"],
                name=p["name"],
                category=p["category"],
                language=p["language"],
                severity=p["severity"],
                description_ru=p.get("description_ru"),
                description_kk=p.get("description_kk"),
                sample_payload=p["sample_payload"],
                reference_url=p.get("reference_url"),
            )
            db.add(db_pattern)

    await db.commit()
    log.info("Attack patterns upserted to PostgreSQL.")

    if milvus_client is None or alemplus_client is None:
        log.warning("Milvus or AlemPlus client not available — skipping vector loading.")
        return

    try:
        milvus_client.ensure_collection()
    except Exception as e:
        log.warning(f"Milvus collection setup failed: {e}")
        return

    to_embed = [p for p in patterns if not milvus_client.has_pattern(p["external_id"])]
    if not to_embed:
        log.info("All patterns already in Milvus.")
        return

    log.info(f"Embedding {len(to_embed)} patterns into Milvus...")
    batch_size = 10
    for i in range(0, len(to_embed), batch_size):
        batch = to_embed[i:i + batch_size]
        texts = [p["sample_payload"] for p in batch]
        try:
            vectors = await alemplus_client.embed(texts)
            for pattern, vector in zip(batch, vectors):
                if vector:
                    milvus_client.upsert_pattern(
                        external_id=pattern["external_id"],
                        vector=vector,
                        metadata={
                            "name": pattern["name"],
                            "category": pattern["category"],
                            "language": pattern["language"],
                            "severity": pattern["severity"],
                        },
                    )
        except Exception as e:
            log.warning(f"Failed to embed batch {i}-{i+batch_size}: {e}")
            continue

    log.info("Pattern loading complete.")
