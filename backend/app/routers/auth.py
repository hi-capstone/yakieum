from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app import security
from app.db import get_db
from app.deps import get_current_user
from app.errors import AppError
from app.models import Profile, ProfileAccess, RefreshToken, User
from app.schemas import LoginIn, PasswordIn, RefreshIn, SignupIn

router = APIRouter()

def issue_tokens(db: Session, user: User):
    refresh = security.new_refresh_token()
    db.add(RefreshToken(token_hash=security.hash_token(refresh), user_id=user.id,
                        expires_at=datetime.now(timezone.utc) + timedelta(days=30)))
    db.commit()
    return {"data": {"access_token": security.create_access_token(user.id),
                     "refresh_token": refresh, "user_type": user.user_type}}

@router.post("/auth/signup", status_code=201)
def signup(body: SignupIn, db: Session = Depends(get_db)):
    user = User(phone=body.phone, name=body.name, user_type=body.user_type,
                password_hash=security.hasher.hash(body.password))
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        raise AppError(409, "PHONE_DUPLICATE", "이미 가입된 번호예요.")
    if body.user_type == "patient":
        profile = Profile(name=body.name, birth_date=body.birth_date)
        db.add(profile)
        db.flush()
        db.add(ProfileAccess(user_id=user.id, profile_id=profile.id, role="owner"))
    return issue_tokens(db, user)

@router.post("/auth/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.phone == body.phone))
    if user is None or not security.hasher.verify(body.password, user.password_hash):
        raise AppError(401, "INVALID_CREDENTIALS", "번호 또는 비밀번호가 맞지 않아요.")
    return issue_tokens(db, user)

@router.post("/auth/refresh")
def refresh(body: RefreshIn, db: Session = Depends(get_db)):
    row = db.get(RefreshToken, security.hash_token(body.refresh_token))
    if row is None or row.expires_at < datetime.now(timezone.utc):
        raise AppError(401, "INVALID_REFRESH_TOKEN", "다시 로그인해 주세요.")
    return {"data": {"access_token": security.create_access_token(row.user_id)}}

@router.post("/auth/logout", status_code=204)
def logout(body: RefreshIn, user: User = Depends(get_current_user),
           db: Session = Depends(get_db)):
    db.execute(delete(RefreshToken).where(
        RefreshToken.token_hash == security.hash_token(body.refresh_token),
        RefreshToken.user_id == user.id))
    db.commit()

@router.delete("/users/me", status_code=204)
def withdraw(body: PasswordIn, user: User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    if not security.hasher.verify(body.password, user.password_hash):
        raise AppError(401, "INVALID_PASSWORD", "비밀번호가 맞지 않아요.")
    owned = select(ProfileAccess.profile_id).where(
        ProfileAccess.user_id == user.id, ProfileAccess.role == "owner")
    db.execute(delete(Profile).where(Profile.id.in_(owned)))
    db.execute(delete(User).where(User.id == user.id))
    db.commit()