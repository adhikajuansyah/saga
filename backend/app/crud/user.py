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


def get_users(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    company_id: int | None = None,
    division_id: int | None = None,
    role: str | None = None,
) -> tuple[int, list[User]]:
    query = db.query(User)

    if company_id is not None:
        query = query.filter(User.company_id == company_id)
    if division_id is not None:
        query = query.filter(User.division_id == division_id)
    if role:
        query = query.filter(User.role == role)
    if search:
        query = query.filter(User.username.ilike(f"%{search}%"))

    total = query.count()
    items = query.order_by(User.id.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return total, items
