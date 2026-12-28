import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app import error_codes as E
from app.config import settings
from app.db import get_db
from app.errors import AppError
from app.models import ProfileAccess, User

bearer = HTTPBearer(auto_error=False)

def get_current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer),
                     db: Session = Depends(get_db)) -> User:
    if cred is None:
        raise AppError(*E.UNAUTHORIZED)
    try:
        data = jwt.decode(cred.credentials, settings.jwt_secret, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise AppError(*E.TOKEN_EXPIRED)
    except jwt.InvalidTokenError:
        raise AppError(*E.UNAUTHORIZED)
    user = db.get(User, int(data["sub"]))
    if user is None:
        raise AppError(*E.UNAUTHORIZED)
    return user

def get_patient_access(patient_id: int, user: User = Depends(get_current_user),
                       db: Session = Depends(get_db)) -> ProfileAccess:
    access = db.get(ProfileAccess, (user.id, patient_id))
    if access is None or (access.role != "owner" and access.status != "ACCEPTED"):
        raise AppError(*E.PATIENT_NOT_FOUND)
    return access