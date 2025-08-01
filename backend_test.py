#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Criminal Database Management System
Tests authentication, CRUD operations, and role-based access control
"""

import requests
import json
from datetime import datetime, timedelta
import sys
import os

# Get backend URL from frontend .env
BACKEND_URL = "https://a8c43fb0-6651-4e6c-8824-c77abf80a433.preview.emergentagent.com/api"

class BackendTester:
    def __init__(self):
        self.base_url = BACKEND_URL
        self.admin_token = None
        self.user_token = None
        self.test_results = {
            "authentication": {"passed": 0, "failed": 0, "details": []},
            "criminal_crud": {"passed": 0, "failed": 0, "details": []},
            "user_management": {"passed": 0, "failed": 0, "details": []},
            "organization_management": {"passed": 0, "failed": 0, "details": []},
            "task_management": {"passed": 0, "failed": 0, "details": []}
        }
        
    def log_result(self, category, test_name, passed, details=""):
        """Log test result"""
        if passed:
            self.test_results[category]["passed"] += 1
            status = "✅ PASS"
        else:
            self.test_results[category]["failed"] += 1
            status = "❌ FAIL"
        
        result = f"{status}: {test_name}"
        if details:
            result += f" - {details}"
        
        self.test_results[category]["details"].append(result)
        print(result)
    
    def test_authentication(self):
        """Test authentication system with JWT"""
        print("\n=== TESTING AUTHENTICATION SYSTEM ===")
        
        # Test 1: Login with admin credentials
        try:
            login_data = {
                "username": "admin",
                "password": "admin123"
            }
            response = requests.post(f"{self.base_url}/auth/login", json=login_data)
            
            if response.status_code == 200:
                data = response.json()
                if "access_token" in data and "user" in data:
                    self.admin_token = data["access_token"]
                    user_info = data["user"]
                    if user_info["role"] == "admin" and user_info["username"] == "admin":
                        self.log_result("authentication", "Admin login with default credentials", True, 
                                      f"Token received, role: {user_info['role']}")
                    else:
                        self.log_result("authentication", "Admin login with default credentials", False, 
                                      f"Unexpected user data: {user_info}")
                else:
                    self.log_result("authentication", "Admin login with default credentials", False, 
                                  f"Missing token or user in response: {data}")
            else:
                self.log_result("authentication", "Admin login with default credentials", False, 
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("authentication", "Admin login with default credentials", False, str(e))
        
        # Test 2: Test invalid credentials
        try:
            login_data = {
                "username": "admin",
                "password": "wrongpassword"
            }
            response = requests.post(f"{self.base_url}/auth/login", json=login_data)
            
            if response.status_code == 401:
                self.log_result("authentication", "Invalid credentials rejection", True, 
                              "Correctly rejected invalid password")
            else:
                self.log_result("authentication", "Invalid credentials rejection", False, 
                              f"Expected 401, got {response.status_code}")
        except Exception as e:
            self.log_result("authentication", "Invalid credentials rejection", False, str(e))
        
        # Test 3: Test JWT token validation
        if self.admin_token:
            try:
                headers = {"Authorization": f"Bearer {self.admin_token}"}
                response = requests.get(f"{self.base_url}/auth/me", headers=headers)
                
                if response.status_code == 200:
                    user_data = response.json()
                    if user_data["username"] == "admin" and user_data["role"] == "admin":
                        self.log_result("authentication", "JWT token validation", True, 
                                      "Token correctly validated and user info retrieved")
                    else:
                        self.log_result("authentication", "JWT token validation", False, 
                                      f"Unexpected user data: {user_data}")
                else:
                    self.log_result("authentication", "JWT token validation", False, 
                                  f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("authentication", "JWT token validation", False, str(e))
        
        # Test 4: Test unauthorized access
        try:
            headers = {"Authorization": "Bearer invalid_token"}
            response = requests.get(f"{self.base_url}/auth/me", headers=headers)
            
            if response.status_code == 401:
                self.log_result("authentication", "Unauthorized access rejection", True, 
                              "Correctly rejected invalid token")
            else:
                self.log_result("authentication", "Unauthorized access rejection", False, 
                              f"Expected 401, got {response.status_code}")
        except Exception as e:
            self.log_result("authentication", "Unauthorized access rejection", False, str(e))
    
    def test_user_management(self):
        """Test user management endpoints (admin only)"""
        print("\n=== TESTING USER MANAGEMENT ===")
        
        if not self.admin_token:
            self.log_result("user_management", "All user management tests", False, 
                          "No admin token available")
            return
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        test_user_id = None
        
        # Test 1: Create new user
        try:
            user_data = {
                "username": "testuser",
                "password": "testpass123",
                "role": "user"
            }
            response = requests.post(f"{self.base_url}/users", json=user_data, headers=headers)
            
            if response.status_code == 200:
                user_info = response.json()
                test_user_id = user_info["id"]
                if user_info["username"] == "testuser" and user_info["role"] == "user":
                    self.log_result("user_management", "Create new user", True, 
                                  f"User created with ID: {test_user_id}")
                else:
                    self.log_result("user_management", "Create new user", False, 
                                  f"Unexpected user data: {user_info}")
            else:
                self.log_result("user_management", "Create new user", False, 
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("user_management", "Create new user", False, str(e))
        
        # Test 2: List users
        try:
            response = requests.get(f"{self.base_url}/users", headers=headers)
            
            if response.status_code == 200:
                users = response.json()
                if isinstance(users, list) and len(users) >= 2:  # admin + test user
                    admin_found = any(u["username"] == "admin" for u in users)
                    test_user_found = any(u["username"] == "testuser" for u in users) if test_user_id else True
                    
                    if admin_found and test_user_found:
                        self.log_result("user_management", "List users", True, 
                                      f"Found {len(users)} users including admin")
                    else:
                        self.log_result("user_management", "List users", False, 
                                      "Missing expected users in list")
                else:
                    self.log_result("user_management", "List users", False, 
                                  f"Expected list with users, got: {users}")
            else:
                self.log_result("user_management", "List users", False, 
                              f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("user_management", "List users", False, str(e))
        
        # Test 3: Test non-admin access (create a user token first)
        if test_user_id:
            try:
                # Login as test user
                login_data = {"username": "testuser", "password": "testpass123"}
                response = requests.post(f"{self.base_url}/auth/login", json=login_data)
                
                if response.status_code == 200:
                    user_token = response.json()["access_token"]
                    user_headers = {"Authorization": f"Bearer {user_token}"}
                    
                    # Try to create user as non-admin
                    user_data = {
                        "username": "unauthorized",
                        "password": "test123",
                        "role": "user"
                    }
                    response = requests.post(f"{self.base_url}/users", json=user_data, headers=user_headers)
                    
                    if response.status_code == 403:
                        self.log_result("user_management", "Non-admin access control", True, 
                                      "Correctly blocked non-admin from creating users")
                    else:
                        self.log_result("user_management", "Non-admin access control", False, 
                                      f"Expected 403, got {response.status_code}")
                else:
                    self.log_result("user_management", "Non-admin access control", False, 
                                  "Could not login as test user")
            except Exception as e:
                self.log_result("user_management", "Non-admin access control", False, str(e))
        
        # Test 4: Delete user
        if test_user_id:
            try:
                response = requests.delete(f"{self.base_url}/users/{test_user_id}", headers=headers)
                
                if response.status_code == 200:
                    self.log_result("user_management", "Delete user", True, 
                                  "User deleted successfully")
                else:
                    self.log_result("user_management", "Delete user", False, 
                                  f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("user_management", "Delete user", False, str(e))
    
    def test_criminal_crud(self):
        """Test criminal database CRUD operations"""
        print("\n=== TESTING CRIMINAL DATABASE CRUD ===")
        
        if not self.admin_token:
            self.log_result("criminal_crud", "All criminal CRUD tests", False, 
                          "No admin token available")
            return
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        criminal_id = None
        
        # Test 1: Create criminal record
        try:
            criminal_data = {
                "nome": "Mario Rossi",
                "crimini": ["Furto", "Rapina"],
                "data_evento": "2024-01-15T10:30:00",
                "caso_criminale": "Caso 2024-001",
                "livello_pericolosita": "pericoloso"
            }
            response = requests.post(f"{self.base_url}/criminals", json=criminal_data, headers=headers)
            
            if response.status_code == 200:
                criminal = response.json()
                criminal_id = criminal["id"]
                if (criminal["nome"] == "Mario Rossi" and 
                    criminal["livello_pericolosita"] == "pericoloso" and
                    len(criminal["crimini"]) == 2):
                    self.log_result("criminal_crud", "Create criminal record", True, 
                                  f"Criminal created with ID: {criminal_id}")
                else:
                    self.log_result("criminal_crud", "Create criminal record", False, 
                                  f"Unexpected criminal data: {criminal}")
            else:
                self.log_result("criminal_crud", "Create criminal record", False, 
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("criminal_crud", "Create criminal record", False, str(e))
        
        # Test 2: Read criminal records
        try:
            response = requests.get(f"{self.base_url}/criminals", headers=headers)
            
            if response.status_code == 200:
                criminals = response.json()
                if isinstance(criminals, list):
                    if criminal_id:
                        found_criminal = any(c["id"] == criminal_id for c in criminals)
                        if found_criminal:
                            self.log_result("criminal_crud", "Read criminal records", True, 
                                          f"Found {len(criminals)} criminal(s) including created one")
                        else:
                            self.log_result("criminal_crud", "Read criminal records", False, 
                                          "Created criminal not found in list")
                    else:
                        self.log_result("criminal_crud", "Read criminal records", True, 
                                      f"Retrieved {len(criminals)} criminal(s)")
                else:
                    self.log_result("criminal_crud", "Read criminal records", False, 
                                  f"Expected list, got: {type(criminals)}")
            else:
                self.log_result("criminal_crud", "Read criminal records", False, 
                              f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("criminal_crud", "Read criminal records", False, str(e))
        
        # Test 3: Update criminal record
        if criminal_id:
            try:
                update_data = {
                    "nome": "Mario Rossi",
                    "crimini": ["Furto", "Rapina", "Evasione"],
                    "data_evento": "2024-01-15T10:30:00",
                    "caso_criminale": "Caso 2024-001-UPDATED",
                    "livello_pericolosita": "non pericoloso"
                }
                response = requests.put(f"{self.base_url}/criminals/{criminal_id}", 
                                      json=update_data, headers=headers)
                
                if response.status_code == 200:
                    updated_criminal = response.json()
                    if (updated_criminal["caso_criminale"] == "Caso 2024-001-UPDATED" and
                        updated_criminal["livello_pericolosita"] == "non pericoloso" and
                        len(updated_criminal["crimini"]) == 3):
                        self.log_result("criminal_crud", "Update criminal record", True, 
                                      "Criminal updated successfully")
                    else:
                        self.log_result("criminal_crud", "Update criminal record", False, 
                                      f"Update not reflected: {updated_criminal}")
                else:
                    self.log_result("criminal_crud", "Update criminal record", False, 
                                  f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("criminal_crud", "Update criminal record", False, str(e))
        
        # Test 4: Delete criminal record
        if criminal_id:
            try:
                response = requests.delete(f"{self.base_url}/criminals/{criminal_id}", headers=headers)
                
                if response.status_code == 200:
                    self.log_result("criminal_crud", "Delete criminal record", True, 
                                  "Criminal deleted successfully")
                else:
                    self.log_result("criminal_crud", "Delete criminal record", False, 
                                  f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("criminal_crud", "Delete criminal record", False, str(e))
    
    def test_organization_management(self):
        """Test organization management endpoints"""
        print("\n=== TESTING ORGANIZATION MANAGEMENT ===")
        
        if not self.admin_token:
            self.log_result("organization_management", "All organization tests", False, 
                          "No admin token available")
            return
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        org_id = None
        
        # Test 1: Create organization
        try:
            org_data = {
                "nome": "Cosa Nostra",
                "descrizione": "Organizzazione criminale siciliana"
            }
            response = requests.post(f"{self.base_url}/organizations", json=org_data, headers=headers)
            
            if response.status_code == 200:
                org = response.json()
                org_id = org["id"]
                if org["nome"] == "Cosa Nostra":
                    self.log_result("organization_management", "Create organization", True, 
                                  f"Organization created with ID: {org_id}")
                else:
                    self.log_result("organization_management", "Create organization", False, 
                                  f"Unexpected org data: {org}")
            else:
                self.log_result("organization_management", "Create organization", False, 
                              f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("organization_management", "Create organization", False, str(e))
        
        # Test 2: List organizations
        try:
            response = requests.get(f"{self.base_url}/organizations", headers=headers)
            
            if response.status_code == 200:
                orgs = response.json()
                if isinstance(orgs, list):
                    if org_id:
                        found_org = any(o["id"] == org_id for o in orgs)
                        if found_org:
                            self.log_result("organization_management", "List organizations", True, 
                                          f"Found {len(orgs)} organization(s)")
                        else:
                            self.log_result("organization_management", "List organizations", False, 
                                          "Created organization not found")
                    else:
                        self.log_result("organization_management", "List organizations", True, 
                                      f"Retrieved {len(orgs)} organization(s)")
                else:
                    self.log_result("organization_management", "List organizations", False, 
                                  f"Expected list, got: {type(orgs)}")
            else:
                self.log_result("organization_management", "List organizations", False, 
                              f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("organization_management", "List organizations", False, str(e))
        
        # Test 3: Create criminal linked to organization
        if org_id:
            try:
                criminal_data = {
                    "nome": "Giuseppe Verdi",
                    "crimini": ["Estorsione"],
                    "data_evento": "2024-02-01T14:00:00",
                    "caso_criminale": "Caso ORG-001",
                    "livello_pericolosita": "pericoloso",
                    "organizzazione_id": org_id
                }
                response = requests.post(f"{self.base_url}/criminals", json=criminal_data, headers=headers)
                
                if response.status_code == 200:
                    criminal = response.json()
                    if (criminal["organizzazione_id"] == org_id and 
                        criminal["organizzazione_nome"] == "Cosa Nostra"):
                        self.log_result("organization_management", "Link criminal to organization", True, 
                                      "Criminal successfully linked to organization")
                        
                        # Clean up the criminal
                        requests.delete(f"{self.base_url}/criminals/{criminal['id']}", headers=headers)
                    else:
                        self.log_result("organization_management", "Link criminal to organization", False, 
                                      f"Organization link not working: {criminal}")
                else:
                    self.log_result("organization_management", "Link criminal to organization", False, 
                                  f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("organization_management", "Link criminal to organization", False, str(e))
        
        # Test 4: Delete organization
        if org_id:
            try:
                response = requests.delete(f"{self.base_url}/organizations/{org_id}", headers=headers)
                
                if response.status_code == 200:
                    self.log_result("organization_management", "Delete organization", True, 
                                  "Organization deleted successfully")
                else:
                    self.log_result("organization_management", "Delete organization", False, 
                                  f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("organization_management", "Delete organization", False, str(e))
    
    def test_task_management(self):
        """Test task board endpoints"""
        print("\n=== TESTING TASK MANAGEMENT ===")
        
        if not self.admin_token:
            self.log_result("task_management", "All task tests", False, 
                          "No admin token available")
            return
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        task_id = None
        
        # Test 1: Create task (admin only)
        try:
            task_data = {
                "titolo": "Investigare caso Rossi",
                "descrizione": "Approfondire le indagini sul caso Mario Rossi"
            }
            response = requests.post(f"{self.base_url}/tasks", json=task_data, headers=headers)
            
            if response.status_code == 200:
                task = response.json()
                task_id = task["id"]
                if (task["titolo"] == "Investigare caso Rossi" and 
                    task["status"] == "todo"):
                    self.log_result("task_management", "Create task (admin only)", True, 
                                  f"Task created with ID: {task_id}")
                else:
                    self.log_result("task_management", "Create task (admin only)", False, 
                                  f"Unexpected task data: {task}")
            else:
                self.log_result("task_management", "Create task (admin only)", False, 
                              f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("task_management", "Create task (admin only)", False, str(e))
        
        # Test 2: List tasks
        try:
            response = requests.get(f"{self.base_url}/tasks", headers=headers)
            
            if response.status_code == 200:
                tasks = response.json()
                if isinstance(tasks, list):
                    if task_id:
                        found_task = any(t["id"] == task_id for t in tasks)
                        if found_task:
                            self.log_result("task_management", "List tasks", True, 
                                          f"Found {len(tasks)} task(s)")
                        else:
                            self.log_result("task_management", "List tasks", False, 
                                          "Created task not found")
                    else:
                        self.log_result("task_management", "List tasks", True, 
                                      f"Retrieved {len(tasks)} task(s)")
                else:
                    self.log_result("task_management", "List tasks", False, 
                                  f"Expected list, got: {type(tasks)}")
            else:
                self.log_result("task_management", "List tasks", False, 
                              f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("task_management", "List tasks", False, str(e))
        
        # Test 3: Update task status
        if task_id:
            try:
                # Update to in_progress
                update_data = {"status": "in_progress"}
                response = requests.put(f"{self.base_url}/tasks/{task_id}", 
                                      json=update_data, headers=headers)
                
                if response.status_code == 200:
                    task = response.json()
                    if task["status"] == "in_progress":
                        # Update to completed
                        update_data = {"status": "completed"}
                        response = requests.put(f"{self.base_url}/tasks/{task_id}", 
                                              json=update_data, headers=headers)
                        
                        if response.status_code == 200:
                            task = response.json()
                            if task["status"] == "completed":
                                self.log_result("task_management", "Update task status", True, 
                                              "Task status updated: todo -> in_progress -> completed")
                            else:
                                self.log_result("task_management", "Update task status", False, 
                                              "Second status update failed")
                        else:
                            self.log_result("task_management", "Update task status", False, 
                                          f"Second update status: {response.status_code}")
                    else:
                        self.log_result("task_management", "Update task status", False, 
                                      "First status update failed")
                else:
                    self.log_result("task_management", "Update task status", False, 
                                  f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("task_management", "Update task status", False, str(e))
        
        # Test 4: Delete task
        if task_id:
            try:
                response = requests.delete(f"{self.base_url}/tasks/{task_id}", headers=headers)
                
                if response.status_code == 200:
                    self.log_result("task_management", "Delete task", True, 
                                  "Task deleted successfully")
                else:
                    self.log_result("task_management", "Delete task", False, 
                                  f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("task_management", "Delete task", False, str(e))
    
    def run_all_tests(self):
        """Run all backend tests"""
        print(f"🚀 Starting Backend API Tests for: {self.base_url}")
        print("=" * 60)
        
        # Run tests in order of priority
        self.test_authentication()
        self.test_user_management()
        self.test_criminal_crud()
        self.test_organization_management()
        self.test_task_management()
        
        # Print summary
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        total_passed = 0
        total_failed = 0
        
        for category, results in self.test_results.items():
            passed = results["passed"]
            failed = results["failed"]
            total_passed += passed
            total_failed += failed
            
            status = "✅" if failed == 0 else "❌"
            print(f"{status} {category.upper().replace('_', ' ')}: {passed} passed, {failed} failed")
            
            # Print details for failed tests
            if failed > 0:
                for detail in results["details"]:
                    if "❌ FAIL" in detail:
                        print(f"   {detail}")
        
        print(f"\n🎯 OVERALL: {total_passed} passed, {total_failed} failed")
        
        if total_failed == 0:
            print("🎉 All backend tests passed!")
            return True
        else:
            print("⚠️  Some backend tests failed - see details above")
            return False

if __name__ == "__main__":
    tester = BackendTester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)