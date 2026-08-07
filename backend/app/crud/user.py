from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.user import User, UserRole


def get_user_by_username(db: Session, username: str) -> User | None:
    return db.query(User).filter(User.username == username).first()


def create_user(db: Session, username: str, password: str, role: UserRole = UserRole.member, company_id: int | None = None, division_id: int | None = None) -> User:
    user = User(username=username, hashed_password=hash_password(password), role=role, company_id=company_id, division_id=division_id)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def get_users(db: Session) -> list[User]:
    return db.query(User).all()
