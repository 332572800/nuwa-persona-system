from sqlmodel import SQLModel, Session, create_engine, select
import os

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
os.makedirs(DATA_DIR, exist_ok=True)

DATABASE_URL = f"sqlite:///{os.path.join(DATA_DIR, 'personas.db')}"

engine = create_engine(DATABASE_URL, echo=False)


def init_db():
    SQLModel.metadata.create_all(engine)
    # Seed default settings if table is empty
    from models import SystemSetting, DEFAULT_SETTINGS
    with Session(engine) as s:
        for k, v in DEFAULT_SETTINGS.items():
            if not s.get(SystemSetting, k):
                s.add(SystemSetting(key=k, value=v))
        s.commit()


def get_session():
    with Session(engine) as session:
        yield session


def get_settings_dict(session: Session) -> dict[str, str]:
    from models import SystemSetting, DEFAULT_SETTINGS
    rows = session.exec(select(SystemSetting)).all()
    result = dict(DEFAULT_SETTINGS)
    for r in rows:
        result[r.key] = r.value
    return result
