from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app import error_codes as E
from app import security
from app.db import get_db
from app.deps import get_current_user
from app.errors import AppError
from app.models import Profile, ProfileAccess, RefreshToken, User
from app.schemas import LoginIn, PasswordIn, RefreshIn, SignupIn

router = APIRouter()

def find_patient_id(db: Session, user: User):
    return db.scalar(select(ProfileAccess.profile_id).where(
        ProfileAccess.user_id == user.id, ProfileAccess.role == "owner"))

def issue_tokens(db: Session, user: User):
    refresh = security.new_refresh_token()
    db.add(RefreshToken(token_hash=security.hash_token(refresh), user_id=user.id,
                        expires_at=datetime.now(timezone.utc) + timedelta(days=60)))
    db.commit()
    return {"data": {"access_token": security.create_access_token(user.id),
                     "refresh_token": refresh, "user_type": user.user_type,
                     "patient_id": find_patient_id(db, user)}}

@router.post("/auth/signup", status_code=201)
def signup(body: SignupIn, db: Session = Depends(get_db)):
    user = User(phone=body.phone, name=body.name, user_type=body.user_type,
                password_hash=security.hasher.hash(body.password))
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        raise AppError(*E.PHONE_DUPLICATE)
    if body.user_type == "PATIENT":
        profile = Profile(name=body.name, birth_date=body.birth_date)
        db.add(profile)
        db.flush()
        db.add(ProfileAccess(user_id=user.id, profile_id=profile.id,
                             role="owner", status="ACCEPTED"))
    return issue_tokens(db, user)

@router.post("/auth/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.phone == body.phone))
    if user is None or not security.hasher.verify(body.password, user.password_hash):
        raise AppError(*E.INVALID_CREDENTIALS)
    return issue_tokens(db, user)

@router.post("/auth/refresh")
def refresh(body: RefreshIn, db: Session = Depends(get_db)):
    row = db.get(RefreshToken, security.hash_token(body.refresh_token))
    if row is None or row.expires_at < datetime.now(timezone.utc):
        raise AppError(*E.INVALID_REFRESH_TOKEN)
    return {"data": {"access_token": security.create_access_token(row.user_id)}}

@router.post("/auth/logout", status_code=204)
def logout(body: RefreshIn, db: Session = Depends(get_db)):
    db.execute(delete(RefreshToken).where(
        RefreshToken.token_hash == security.hash_token(body.refresh_token)))
    db.commit()

@router.get("/users/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    patient_id = find_patient_id(db, user)
    profile = db.get(Profile, patient_id) if patient_id else None
    created_at = user.created_at.astimezone(timezone(timedelta(hours=9)))
    return {"data": {"id": user.id, "user_type": user.user_type,
                     "name": user.name, "phone": user.phone,
                     "birth_date": profile.birth_date if profile else None,
                     "patient_id": patient_id,
                     "created_at": created_at.replace(microsecond=0)}}


@router.delete("/users/me", status_code=204)
def withdraw(body: PasswordIn, user: User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    if not security.hasher.verify(body.password, user.password_hash):
        raise AppError(*E.INVALID_PASSWORD)
    owned = select(ProfileAccess.profile_id).where(
        ProfileAccess.user_id == user.id, ProfileAccess.role == "owner")
    db.execute(delete(Profile).where(Profile.id.in_(owned)))
    db.execute(delete(User).where(User.id == user.id))
    db.commit()