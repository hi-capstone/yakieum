import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app.config import settings
from app.db import get_db
from app.errors import AppError
from app.models import ProfileAccess, User

bearer = HTTPBearer(auto_error=False)

def get_current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer),
                     db: Session = Depends(get_db)) -> User:
    if cred is None:
        raise AppError(401, "UNAUTHORIZED", "로그인이 필요해요.")
    try:
        data = jwt.decode(cred.credentials, settings.jwt_secret, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise AppError(401, "TOKEN_EXPIRED", "로그인이 만료됐어요.")
    except jwt.InvalidTokenError:
        raise AppError(401, "UNAUTHORIZED", "로그인이 필요해요.")
    user = db.get(User, int(data["sub"]))
    if user is None:
        raise AppError(401, "UNAUTHORIZED", "로그인이 필요해요.")
    return user

def check_profile_access(db: Session, user: User, profile_id: int) -> ProfileAccess:
    access = db.get(ProfileAccess, (user.id, profile_id))
    if access is None:
        raise AppError(404, "PROFILE_NOT_FOUND", "프로필을 찾을 수 없어요.")
    return access