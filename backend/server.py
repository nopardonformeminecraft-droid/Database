from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timedelta
import jwt
import bcrypt
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT settings
JWT_SECRET = "your-secret-key-change-in-production"
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# Enums
class DangerLevel(str, Enum):
    PERICOLOSO = "pericoloso"
    NON_PERICOLOSO = "non_pericoloso"

class TaskStatus(str, Enum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"

class UserRole(str, Enum):
    SUPERADMIN = "*"
    ADMIN = "admin"
    USER = "user"

# Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    password_hash: str
    role: UserRole
    created_at: datetime = Field(default_factory=datetime.utcnow)

class UserCreate(BaseModel):
    username: str
    password: str
    role: UserRole

class UserResponse(BaseModel):
    id: str
    username: str
    role: UserRole
    created_at: datetime

class LoginRequest(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class Criminal(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nome: str
    crimini: List[str]
    data_evento: datetime
    caso_criminale: str
    livello_pericolosita: DangerLevel
    organizzazione_id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class CriminalCreate(BaseModel):
    nome: str
    crimini: List[str]
    data_evento: datetime
    caso_criminale: str
    livello_pericolosita: DangerLevel
    organizzazione_id: Optional[str] = None

class CriminalResponse(BaseModel):
    id: str
    nome: str
    crimini: List[str]
    data_evento: datetime
    caso_criminale: str
    livello_pericolosita: DangerLevel
    organizzazione_id: Optional[str]
    organizzazione_nome: Optional[str]
    created_at: datetime

class Organization(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nome: str
    descrizione: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class OrganizationCreate(BaseModel):
    nome: str
    descrizione: Optional[str] = None

class Task(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    titolo: str
    descrizione: Optional[str] = None
    status: TaskStatus
    assegnato_a: Optional[str] = None  # user_id
    created_by: str  # user_id
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class TaskCreate(BaseModel):
    titolo: str
    descrizione: Optional[str] = None
    assegnato_a: Optional[str] = None

class TaskUpdate(BaseModel):
    status: TaskStatus

# Utility functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except jwt.PyJWTError:
        raise credentials_exception
    
    user = await db.users.find_one({"username": username})
    if user is None:
        raise credentials_exception
    return User(**user)

async def get_admin_user(current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.ADMIN, UserRole.SUPERADMIN]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Admin privileges required."
        )
    return current_user

async def get_superadmin_user(current_user: User = Depends(get_current_user)):
    if current_user.role != UserRole.SUPERADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Super admin privileges required."
        )
    return current_user

# Initialize admin user if not exists
async def init_admin():
    # Create super admin
    superadmin_exists = await db.users.find_one({"role": "*"})
    if not superadmin_exists:
        superadmin_user = User(
            username="superadmin",
            password_hash=hash_password("super123"),
            role=UserRole.SUPERADMIN
        )
        await db.users.insert_one(superadmin_user.dict())
        logging.info("Super admin user created: username=superadmin, password=super123")
    
    # Create regular admin
    admin_exists = await db.users.find_one({"role": "admin"})
    if not admin_exists:
        admin_user = User(
            username="admin",
            password_hash=hash_password("admin123"),
            role=UserRole.ADMIN
        )
        await db.users.insert_one(admin_user.dict())
        logging.info("Admin user created: username=admin, password=admin123")

# Auth routes
@api_router.post("/auth/login", response_model=LoginResponse)
async def login(login_data: LoginRequest):
    user = await db.users.find_one({"username": login_data.username})
    if not user or not verify_password(login_data.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    access_token = create_access_token(data={"sub": user["username"]})
    user_response = UserResponse(**user)
    
    return LoginResponse(
        access_token=access_token,
        token_type="bearer",
        user=user_response
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    return UserResponse(**current_user.dict())

# User management routes (Admin only)
@api_router.post("/users", response_model=UserResponse)
async def create_user(user_data: UserCreate, admin_user: User = Depends(get_admin_user)):
    # Check if user already exists
    existing_user = await db.users.find_one({"username": user_data.username})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already exists"
        )
    
    user = User(
        username=user_data.username,
        password_hash=hash_password(user_data.password),
        role=user_data.role
    )
    await db.users.insert_one(user.dict())
    return UserResponse(**user.dict())

@api_router.get("/users", response_model=List[UserResponse])
async def get_users(admin_user: User = Depends(get_admin_user)):
    users = await db.users.find().to_list(1000)
    return [UserResponse(**user) for user in users]

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, current_user: User = Depends(get_current_user)):
    # Get user to be deleted
    user_to_delete = await db.users.find_one({"id": user_id})
    if not user_to_delete:
        raise HTTPException(status_code=404, detail="User not found")
    
    user_to_delete_role = user_to_delete["role"]
    
    # Permission logic:
    # - Super admin (*) can delete anyone
    # - Admin can delete only users (not admin or super admin)
    # - Users cannot delete anyone
    
    if current_user.role == UserRole.SUPERADMIN:
        # Super admin can delete anyone
        pass
    elif current_user.role == UserRole.ADMIN:
        # Admin can only delete users
        if user_to_delete_role in [UserRole.ADMIN, UserRole.SUPERADMIN]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin cannot delete admin or super admin users"
            )
    else:
        # Users cannot delete anyone
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Admin privileges required."
        )
    
    result = await db.users.delete_one({"id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User deleted successfully"}

# Criminal management routes
@api_router.post("/criminals", response_model=CriminalResponse)
async def create_criminal(criminal_data: CriminalCreate, admin_user: User = Depends(get_admin_user)):
    criminal = Criminal(**criminal_data.dict())
    await db.criminals.insert_one(criminal.dict())
    
    # Get organization name if exists
    org_name = None
    if criminal.organizzazione_id:
        org = await db.organizations.find_one({"id": criminal.organizzazione_id})
        if org:
            org_name = org["nome"]
    
    response = CriminalResponse(**criminal.dict(), organizzazione_nome=org_name)
    return response

@api_router.get("/criminals", response_model=List[CriminalResponse])
async def get_criminals(current_user: User = Depends(get_current_user)):
    criminals = await db.criminals.find().to_list(1000)
    response_criminals = []
    
    for criminal in criminals:
        org_name = None
        if criminal.get("organizzazione_id"):
            org = await db.organizations.find_one({"id": criminal["organizzazione_id"]})
            if org:
                org_name = org["nome"]
        
        criminal_response = CriminalResponse(**criminal, organizzazione_nome=org_name)
        response_criminals.append(criminal_response)
    
    return response_criminals

@api_router.put("/criminals/{criminal_id}", response_model=CriminalResponse)
async def update_criminal(criminal_id: str, criminal_data: CriminalCreate, admin_user: User = Depends(get_admin_user)):
    criminal_dict = criminal_data.dict()
    result = await db.criminals.update_one({"id": criminal_id}, {"$set": criminal_dict})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Criminal not found")
    
    updated_criminal = await db.criminals.find_one({"id": criminal_id})
    
    # Get organization name if exists
    org_name = None
    if updated_criminal.get("organizzazione_id"):
        org = await db.organizations.find_one({"id": updated_criminal["organizzazione_id"]})
        if org:
            org_name = org["nome"]
    
    response = CriminalResponse(**updated_criminal, organizzazione_nome=org_name)
    return response

@api_router.delete("/criminals/{criminal_id}")
async def delete_criminal(criminal_id: str, admin_user: User = Depends(get_admin_user)):
    result = await db.criminals.delete_one({"id": criminal_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Criminal not found")
    return {"message": "Criminal deleted successfully"}

# Organization management routes
@api_router.post("/organizations", response_model=Organization)
async def create_organization(org_data: OrganizationCreate, admin_user: User = Depends(get_admin_user)):
    organization = Organization(**org_data.dict())
    await db.organizations.insert_one(organization.dict())
    return organization

@api_router.get("/organizations", response_model=List[Organization])
async def get_organizations(current_user: User = Depends(get_current_user)):
    organizations = await db.organizations.find().to_list(1000)
    return [Organization(**org) for org in organizations]

@api_router.put("/organizations/{org_id}", response_model=Organization)
async def update_organization(org_id: str, org_data: OrganizationCreate, admin_user: User = Depends(get_admin_user)):
    org_dict = org_data.dict()
    result = await db.organizations.update_one({"id": org_id}, {"$set": org_dict})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Organization not found")
    
    updated_org = await db.organizations.find_one({"id": org_id})
    return Organization(**updated_org)

@api_router.delete("/organizations/{org_id}")
async def delete_organization(org_id: str, admin_user: User = Depends(get_admin_user)):
    result = await db.organizations.delete_one({"id": org_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Organization not found")
    return {"message": "Organization deleted successfully"}

@api_router.get("/organizations/{org_id}/members", response_model=List[CriminalResponse])
async def get_organization_members(org_id: str, current_user: User = Depends(get_current_user)):
    # Get organization to verify it exists
    org = await db.organizations.find_one({"id": org_id})
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    
    # Get all criminals in this organization
    criminals = await db.criminals.find({"organizzazione_id": org_id}).to_list(1000)
    response_criminals = []
    
    for criminal in criminals:
        criminal_response = CriminalResponse(**criminal, organizzazione_nome=org["nome"])
        response_criminals.append(criminal_response)
    
    return response_criminals

# Task management routes
@api_router.post("/tasks", response_model=Task)
async def create_task(task_data: TaskCreate, current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.ADMIN, UserRole.SUPERADMIN]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admin can create tasks"
        )
    
    task = Task(**task_data.dict(), created_by=current_user.id, status=TaskStatus.TODO)
    await db.tasks.insert_one(task.dict())
    return task

@api_router.get("/tasks", response_model=List[Task])
async def get_tasks(current_user: User = Depends(get_current_user)):
    tasks = await db.tasks.find().to_list(1000)
    return [Task(**task) for task in tasks]

class TaskUpdateFull(BaseModel):
    titolo: Optional[str] = None
    descrizione: Optional[str] = None
    status: Optional[TaskStatus] = None

@api_router.put("/tasks/{task_id}/status", response_model=Task)
async def update_task_status(task_id: str, task_update: TaskUpdate, current_user: User = Depends(get_current_user)):
    task_dict = {"status": task_update.status, "updated_at": datetime.utcnow()}
    result = await db.tasks.update_one({"id": task_id}, {"$set": task_dict})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    
    updated_task = await db.tasks.find_one({"id": task_id})
    return Task(**updated_task)

@api_router.put("/tasks/{task_id}", response_model=Task)
async def update_task(task_id: str, task_update: TaskUpdateFull, current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.ADMIN, UserRole.SUPERADMIN]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admin can modify tasks"
        )
    
    update_dict = {}
    if task_update.titolo is not None:
        update_dict["titolo"] = task_update.titolo
    if task_update.descrizione is not None:
        update_dict["descrizione"] = task_update.descrizione
    if task_update.status is not None:
        update_dict["status"] = task_update.status
    
    update_dict["updated_at"] = datetime.utcnow()
    
    result = await db.tasks.update_one({"id": task_id}, {"$set": update_dict})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    
    updated_task = await db.tasks.find_one({"id": task_id})
    return Task(**updated_task)

@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str, current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.ADMIN, UserRole.SUPERADMIN]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admin can delete tasks"
        )
    
    result = await db.tasks.delete_one({"id": task_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"message": "Task deleted successfully"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    await init_admin()

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()