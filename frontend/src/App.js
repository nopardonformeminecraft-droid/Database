import React, { useState, useEffect, createContext, useContext } from 'react';
import './App.css';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Auth Context
const AuthContext = createContext();

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUserInfo();
    }
  }, [token]);

  const fetchUserInfo = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`);
      setUser(response.data);
    } catch (error) {
      console.error('Error fetching user info:', error);
      logout();
    }
  };

  const login = async (username, password) => {
    try {
      const response = await axios.post(`${API}/auth/login`, { username, password });
      const { access_token, user } = response.data;
      
      localStorage.setItem('token', access_token);
      setToken(access_token);
      setUser(user);
      axios.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
      
      return { success: true };
    } catch (error) {
      return { success: false, error: error.response?.data?.detail || 'Login failed' };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    delete axios.defaults.headers.common['Authorization'];
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
};

// Login Component
const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const result = await login(username, password);
    if (!result.success) {
      setError(result.error);
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center">
      <div className="max-w-md w-full space-y-8 bg-gray-800 p-8 rounded-lg shadow-lg">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-white">
            🚔 Sistema Database Criminali
          </h2>
          <p className="mt-2 text-center text-sm text-gray-400">
            Accedi con le tue credenziali
          </p>
        </div>
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="username" className="sr-only">Username</label>
            <input
              id="username"
              name="username"
              type="text"
              required
              className="appearance-none rounded-md relative block w-full px-3 py-2 border border-gray-600 placeholder-gray-500 text-white bg-gray-700 focus:outline-none focus:ring-red-500 focus:border-red-500 focus:z-10 sm:text-sm"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="password" className="sr-only">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              className="appearance-none rounded-md relative block w-full px-3 py-2 border border-gray-600 placeholder-gray-500 text-white bg-gray-700 focus:outline-none focus:ring-red-500 focus:border-red-500 focus:z-10 sm:text-sm"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <div className="text-red-400 text-sm text-center">{error}</div>
          )}
          <div>
            <button
              type="submit"
              disabled={isLoading}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50"
            >
              {isLoading ? 'Accesso in corso...' : 'Accedi'}
            </button>
          </div>
        </form>
        <div className="text-center text-sm text-gray-400">
          <p>Admin: username=admin, password=admin123</p>
          <p>Super Admin: username=superadmin, password=super123</p>
        </div>
      </div>
    </div>
  );
};

// Admin Dashboard
const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('criminals');
  const [criminals, setCriminals] = useState([]);
  const [users, setUsers] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('');
  const [editItem, setEditItem] = useState(null);
  const { logout, user } = useAuth();

  // Fetch data functions
  const fetchCriminals = async () => {
    try {
      const response = await axios.get(`${API}/criminals`);
      setCriminals(response.data);
    } catch (error) {
      console.error('Error fetching criminals:', error);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API}/users`);
      setUsers(response.data);
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const fetchOrganizations = async () => {
    try {
      const response = await axios.get(`${API}/organizations`);
      setOrganizations(response.data);
    } catch (error) {
      console.error('Error fetching organizations:', error);
    }
  };

  const fetchTasks = async () => {
    try {
      const response = await axios.get(`${API}/tasks`);
      setTasks(response.data);
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  };

  useEffect(() => {
    fetchCriminals();
    fetchUsers();
    fetchOrganizations();
    fetchTasks();
  }, []);

  const openModal = (type, item = null) => {
    setModalType(type);
    setEditItem(item);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditItem(null);
  };

  const handleDelete = async (type, id) => {
    if (!window.confirm('Sei sicuro di voler eliminare questo elemento?')) {
      return;
    }

    try {
      await axios.delete(`${API}/${type}/${id}`);
      // Refresh appropriate data
      if (type === 'criminals') fetchCriminals();
      else if (type === 'users') fetchUsers();
      else if (type === 'organizations') fetchOrganizations();
      else if (type === 'tasks') fetchTasks();
    } catch (error) {
      console.error(`Error deleting ${type}:`, error);
      alert(`Errore nell'eliminazione dell'elemento`);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center">
              <h1 className="text-2xl font-bolt text-red-400">🚔 Pannello Amministratore</h1>
            </div>
            <button
              onClick={logout}
              className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-md text-sm font-medium"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8">
            {[
              { id: 'criminals', label: '👤 Criminali', count: criminals.length },
              { id: 'users', label: '👥 Utenti', count: users.length },
              { id: 'organizations', label: '🏢 Organizzazioni', count: organizations.length },
              { id: 'tasks', label: '📋 Task Board', count: tasks.length }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-red-500 text-red-400'
                    : 'border-transparent text-gray-300 hover:text-white hover:border-gray-300'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        {activeTab === 'criminals' && (
          <CriminalsTab 
            criminals={criminals} 
            organizations={organizations}
            onRefresh={fetchCriminals}
            onAdd={() => openModal('criminal')}
            onEdit={(criminal) => openModal('criminal', criminal)}
            onDelete={(id) => handleDelete('criminals', id)}
          />
        )}
        {activeTab === 'users' && (
          <UsersTab 
            users={users} 
            onRefresh={fetchUsers}
            onAdd={() => openModal('user')}
            onDelete={(id) => handleDelete('users', id)}
            currentUser={user}
          />
        )}
        {activeTab === 'organizations' && (
          <OrganizationsTab 
            organizations={organizations} 
            onRefresh={fetchOrganizations}
            onAdd={() => openModal('organization')}
            onEdit={(org) => openModal('organization', org)}
            onDelete={(id) => handleDelete('organizations', id)}
          />
        )}
        {activeTab === 'tasks' && (
          <TasksTab 
            tasks={tasks} 
            onRefresh={fetchTasks}
            onAdd={() => openModal('task')}
            onEdit={(task) => openModal('task', task)}
            onDelete={(id) => handleDelete('tasks', id)}
          />
        )}
      </main>

      {/* Modal would go here */}
      {showModal && (
        <Modal 
          type={modalType} 
          item={editItem}
          onClose={closeModal}
          organizations={organizations}
          onRefresh={() => {
            fetchCriminals();
            fetchUsers();
            fetchOrganizations();
            fetchTasks();
          }}
        />
      )}
    </div>
  );
};

// Main Modal Component
const Modal = ({ type, item, onClose, organizations, onRefresh }) => {
  const isEdit = !!item;
  
  switch (type) {
    case 'criminal':
      return isEdit ? 
        <EditCriminalModal criminal={item} onClose={onClose} organizations={organizations} onRefresh={onRefresh} /> :
        <CriminalModal onClose={onClose} organizations={organizations} onRefresh={onRefresh} />;
    case 'user':
      return <UserModal onClose={onClose} onRefresh={onRefresh} />;
    case 'organization':
      return isEdit ?
        <EditOrganizationModal organization={item} onClose={onClose} onRefresh={onRefresh} /> :
        <OrganizationModal onClose={onClose} onRefresh={onRefresh} />;
    case 'task':
      return isEdit ?
        <EditTaskModal task={item} onClose={onClose} onRefresh={onRefresh} /> :
        <TaskModal onClose={onClose} onRefresh={onRefresh} />;
    default:
      return null;
  }
};

// User Dashboard
const UserDashboard = () => {
  const [activeTab, setActiveTab] = useState('criminals');
  const [criminals, setCriminals] = useState([]);
  const [tasks, setTasks] = useState([]);
  const { logout } = useAuth();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [criminalsRes, tasksRes] = await Promise.all([
          axios.get(`${API}/criminals`),
          axios.get(`${API}/tasks`)
        ]);
        setCriminals(criminalsRes.data);
        setTasks(tasksRes.data);
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };
    fetchData();
  }, []);

  const updateTaskStatus = async (taskId, newStatus) => {
    try {
      await axios.put(`${API}/tasks/${taskId}`, { status: newStatus });
      const response = await axios.get(`${API}/tasks`);
      setTasks(response.data);
    } catch (error) {
      console.error('Error updating task:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center">
              <h1 className="text-2xl font-bolt text-blue-400">🕵️ Dashboard Utente</h1>
            </div>
            <button
              onClick={logout}
              className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-md text-sm font-medium"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8">
            <button
              onClick={() => setActiveTab('criminals')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'criminals'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-gray-300 hover:text-white hover:border-gray-300'
              }`}
            >
              📄 Database Criminali
            </button>
            <button
              onClick={() => setActiveTab('tasks')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'tasks'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-gray-300 hover:text-white hover:border-gray-300'
              }`}
            >
              📋 Task Board
            </button>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        {activeTab === 'criminals' && (
          <div className="px-4 py-6">
            <h2 className="text-xl font-semibold mb-4">Database Precedenti Penali</h2>
            <div className="grid gap-4">
              {criminals.map((criminal) => (
                <div key={criminal.id} className="bg-gray-800 rounded-lg p-6 shadow-lg">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-white">{criminal.nome}</h3>
                      <p className="text-gray-400 mt-1">Caso: {criminal.caso_criminale}</p>
                      <p className="text-gray-400">Data: {new Date(criminal.data_evento).toLocaleDateString()}</p>
                      {criminal.organizzazione_nome && (
                        <p className="text-gray-400">Organizzazione: {criminal.organizzazione_nome}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        criminal.livello_pericolosita === 'pericoloso' 
                          ? 'bg-red-100 text-red-800'
                          : 'bg-green-100 text-green-800'
                      }`}>
                        {criminal.livello_pericolosita}
                      </span>
                    </div>
                  </div>
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-gray-300">Crimini:</h4>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {criminal.crimini.map((crimine, index) => (
                        <span key={index} className="bg-gray-700 px-2 py-1 rounded text-sm">
                          {crimine}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {activeTab === 'tasks' && (
          <div className="px-4 py-6">
            <h2 className="text-xl font-semibold mb-6">Task Board</h2>
            <TaskBoard tasks={tasks} onUpdateTask={updateTaskStatus} />
          </div>
        )}
      </main>
    </div>
  );
};

// Kanban Board Component
const TaskBoard = ({ tasks, onUpdateTask, onEdit, onDelete, showActions = false }) => {
  const columns = [
    { id: 'todo', title: 'Da fare', status: 'todo' },
    { id: 'in_progress', title: 'In corso', status: 'in_progress' },
    { id: 'completed', title: 'Completati', status: 'completed' }
  ];

  const getTasksByStatus = (status) => {
    return tasks.filter(task => task.status === status);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {columns.map((column) => (
        <div key={column.id} className="bg-gray-800 rounded-lg p-4">
          <h3 className="font-semibold text-lg mb-4 text-center">{column.title}</h3>
          <div className="space-y-3 min-h-32">
            {getTasksByStatus(column.status).map((task) => (
              <div
                key={task.id}
                className="bg-gray-700 p-3 rounded-lg cursor-pointer hover:bg-gray-600 transition-colors"
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/plain', task.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const draggedTaskId = e.dataTransfer.getData('text/plain');
                  if (draggedTaskId !== task.id) {
                    onUpdateTask(draggedTaskId, column.status);
                  }
                }}
              >
                <h4 className="font-medium">{task.titolo}</h4>
                {task.descrizione && (
                  <p className="text-sm text-gray-400 mt-1">{task.descrizione}</p>
                )}
                <div className="flex justify-between mt-2">
                  <span className="text-xs text-gray-500">
                    {new Date(task.created_at).toLocaleDateString()}
                  </span>
                  <div className="flex space-x-1">
                    {showActions && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit(task);
                          }}
                          className="text-xs bg-blue-600 hover:bg-blue-700 px-2 py-1 rounded"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(task.id);
                          }}
                          className="text-xs bg-red-600 hover:bg-red-700 px-2 py-1 rounded"
                        >
                          🗑️
                        </button>
                      </>
                    )}
                    {column.status !== 'todo' && (
                      <button
                        onClick={() => onUpdateTask(task.id, 'todo')}
                        className="text-xs bg-yellow-600 hover:bg-yellow-700 px-2 py-1 rounded"
                      >
                        ⬅️
                      </button>
                    )}
                    {column.status !== 'completed' && (
                      <button
                        onClick={() => onUpdateTask(task.id, column.status === 'todo' ? 'in_progress' : 'completed')}
                        className="text-xs bg-green-600 hover:bg-green-700 px-2 py-1 rounded"
                      >
                        ➡️
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

// Placeholder components for tabs
const CriminalsTab = ({ criminals, organizations, onRefresh, onAdd, onEdit, onDelete }) => (
  <div className="px-4 py-6">
    <div className="flex justify-between items-center mb-6">
      <h2 className="text-xl font-semibold">Gestione Criminali</h2>
      <button
        onClick={() => onAdd()}
        className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-md text-sm font-medium"
      >
        + Aggiungi Criminale
      </button>
    </div>
    <div className="grid gap-4">
      {criminals.map((criminal) => (
        <div key={criminal.id} className="bg-gray-800 rounded-lg p-6 shadow-lg">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-white">{criminal.nome}</h3>
              <p className="text-gray-400 mt-1">Caso: {criminal.caso_criminale}</p>
              <p className="text-gray-400">Data: {new Date(criminal.data_evento).toLocaleDateString()}</p>
              {criminal.organizzazione_nome && (
                <p className="text-gray-400">Organizzazione: {criminal.organizzazione_nome}</p>
              )}
            </div>
            <div className="text-right flex flex-col gap-2">
              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                criminal.livello_pericolosita === 'pericoloso' 
                  ? 'bg-red-100 text-red-800'
                  : 'bg-green-100 text-green-800'
              }`}>
                {criminal.livello_pericolosita}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => onEdit(criminal)}
                  className="bg-blue-600 hover:bg-blue-700 px-2 py-1 rounded text-xs"
                >
                  ✏️ Modifica
                </button>
                <button
                  onClick={() => onDelete(criminal.id)}
                  className="bg-red-600 hover:bg-red-700 px-2 py-1 rounded text-xs"
                >
                  🗑️ Elimina
                </button>
              </div>
            </div>
          </div>
          <div className="mt-4">
            <h4 className="text-sm font-medium text-gray-300">Crimini:</h4>
            <div className="flex flex-wrap gap-2 mt-2">
              {criminal.crimini.map((crimine, index) => (
                <span key={index} className="bg-gray-700 px-2 py-1 rounded text-sm">
                  {crimine}
                </span>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const UsersTab = ({ users, onRefresh, onAdd, onDelete, currentUser }) => (
  <div className="px-4 py-6">
    <div className="flex justify-between items-center mb-6">
      <h2 className="text-xl font-semibold">Gestione Utenti</h2>
      <button
        onClick={() => onAdd()}
        className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-md text-sm font-medium"
      >
        + Aggiungi Utente
      </button>
    </div>
    <div className="bg-gray-800 rounded-lg overflow-hidden">
      <table className="min-w-full divide-y divide-gray-700">
        <thead className="bg-gray-700">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Username
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Ruolo
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Data Creazione
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Azioni
            </th>
          </tr>
        </thead>
        <tbody className="bg-gray-800 divide-y divide-gray-700">
          {users.map((user) => (
            <tr key={user.id}>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-white">
                {user.username}
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                  user.role === '*' 
                    ? 'bg-purple-100 text-purple-800'
                    : user.role === 'admin' 
                    ? 'bg-red-100 text-red-800'
                    : 'bg-blue-100 text-blue-800'
                }`}>
                  {user.role === '*' ? 'Super Admin' : user.role}
                </span>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                {new Date(user.created_at).toLocaleDateString()}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm">
                {user.id !== currentUser?.id && (
                  <button
                    onClick={() => onDelete(user.id)}
                    className="bg-red-600 hover:bg-red-700 px-2 py-1 rounded text-xs text-white"
                  >
                    🗑️ Elimina
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

const OrganizationsTab = ({ organizations, onRefresh, onAdd, onEdit, onDelete }) => {
  const [orgMembers, setOrgMembers] = useState({});

  const fetchOrgMembers = async (orgId) => {
    try {
      const response = await axios.get(`${API}/organizations/${orgId}/members`);
      setOrgMembers(prev => ({ ...prev, [orgId]: response.data }));
    } catch (error) {
      console.error('Error fetching organization members:', error);
    }
  };

  React.useEffect(() => {
    organizations.forEach(org => {
      fetchOrgMembers(org.id);
    });
  }, [organizations]);

  return (
    <div className="px-4 py-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Gestione Organizzazioni</h2>
        <button
          onClick={() => onAdd()}
          className="bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded-md text-sm font-medium"
        >
          + Aggiungi Organizzazione
        </button>
      </div>
      <div className="grid gap-4">
        {organizations.map((org) => (
          <div key={org.id} className="bg-gray-800 rounded-lg p-6 shadow-lg">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-lg font-semibold text-white">{org.nome}</h3>
                {org.descrizione && (
                  <p className="text-gray-400 mt-2">{org.descrizione}</p>
                )}
                <p className="text-sm text-gray-500 mt-2">
                  Creata: {new Date(org.created_at).toLocaleDateString()}
                </p>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => onEdit(org)}
                  className="bg-blue-600 hover:bg-blue-700 px-2 py-1 rounded text-xs"
                >
                  ✏️ Modifica
                </button>
                <button
                  onClick={() => onDelete(org.id)}
                  className="bg-red-600 hover:bg-red-700 px-2 py-1 rounded text-xs"
                >
                  🗑️ Elimina
                </button>
              </div>
            </div>
            
            {/* Members section */}
            <div className="mt-4 border-t border-gray-700 pt-4">
              <h4 className="text-sm font-medium text-gray-300 mb-2">
                Membri ({orgMembers[org.id]?.length || 0})
              </h4>
              {orgMembers[org.id] && orgMembers[org.id].length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {orgMembers[org.id].map((member) => (
                    <div key={member.id} className="bg-gray-700 p-2 rounded text-sm">
                      <span className="font-medium">{member.nome}</span>
                      <span className={`ml-2 px-1 py-0.5 text-xs rounded ${
                        member.livello_pericolosita === 'pericoloso' 
                          ? 'bg-red-200 text-red-800'
                          : 'bg-green-200 text-green-800'
                      }`}>
                        {member.livello_pericolosita}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-sm">Nessun membro associato</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const TasksTab = ({ tasks, onRefresh, onAdd, onEdit, onDelete }) => (
  <div className="px-4 py-6">
    <div className="flex justify-between items-center mb-6">
      <h2 className="text-xl font-semibold">Gestione Task</h2>
      <button
        onClick={() => onAdd()}
        className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded-md text-sm font-medium"
      >
        + Aggiungi Task
      </button>
    </div>
    <TaskBoard tasks={tasks} onUpdateTask={async (taskId, newStatus) => {
      try {
        await axios.put(`${API}/tasks/${taskId}/status`, { status: newStatus });
        onRefresh();
      } catch (error) {
        console.error('Error updating task:', error);
      }
    }} onEdit={onEdit} onDelete={onDelete} showActions={true} />
  </div>
);

// Modal Components
const CriminalModal = ({ onClose, organizations, onRefresh }) => {
  const [formData, setFormData] = useState({
    nome: '',
    crimini: [''],
    data_evento: '',
    caso_criminale: '',
    livello_pericolosita: 'non_pericoloso',
    organizzazione_id: ''
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const submitData = {
        ...formData,
        crimini: formData.crimini.filter(c => c.trim() !== ''),
        data_evento: new Date(formData.data_evento).toISOString(),
        organizzazione_id: formData.organizzazione_id || null
      };
      
      await axios.post(`${API}/criminals`, submitData);
      onRefresh();
      onClose();
    } catch (error) {
      console.error('Error creating criminal:', error);
      alert('Errore nella creazione del criminale');
    }
    setIsLoading(false);
  };

  const addCrimeField = () => {
    setFormData({...formData, crimini: [...formData.crimini, '']});
  };

  const updateCrime = (index, value) => {
    const newCrimini = [...formData.crimini];
    newCrimini[index] = value;
    setFormData({...formData, crimini: newCrimini});
  };

  const removeCrime = (index) => {
    const newCrimini = formData.crimini.filter((_, i) => i !== index);
    setFormData({...formData, crimini: newCrimini});
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 p-6 rounded-lg max-w-2xl w-full mx-4 max-h-96 overflow-y-auto">
        <h3 className="text-lg font-semibold mb-4">Aggiungi Criminale</h3>
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Nome</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.nome}
                onChange={(e) => setFormData({...formData, nome: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Caso Criminale</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.caso_criminale}
                onChange={(e) => setFormData({...formData, caso_criminale: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Data Evento</label>
              <input
                type="date"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.data_evento}
                onChange={(e) => setFormData({...formData, data_evento: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Livello Pericolosità</label>
              <select
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.livello_pericolosita}
                onChange={(e) => setFormData({...formData, livello_pericolosita: e.target.value})}
              >
                <option value="non_pericoloso">Non Pericoloso</option>
                <option value="pericoloso">Pericoloso</option>
              </select>
            </div>
          </div>
          
          <div className="mt-4">
            <label className="block text-sm font-medium mb-2">Organizzazione</label>
            <select
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
              value={formData.organizzazione_id}
              onChange={(e) => setFormData({...formData, organizzazione_id: e.target.value})}
            >
              <option value="">Nessuna Organizzazione</option>
              {organizations.map(org => (
                <option key={org.id} value={org.id}>{org.nome}</option>
              ))}
            </select>
          </div>

          <div className="mt-4">
            <label className="block text-sm font-medium mb-2">Crimini</label>
            {formData.crimini.map((crimine, index) => (
              <div key={index} className="flex gap-2 mb-2">
                <input
                  type="text"
                  className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                  value={crimine}
                  onChange={(e) => updateCrime(index, e.target.value)}
                  placeholder="Nome del crimine"
                />
                {formData.crimini.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeCrime(index)}
                    className="px-3 py-2 bg-red-600 hover:bg-red-700 rounded-md"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={addCrimeField}
              className="text-blue-400 hover:text-blue-300 text-sm"
            >
              + Aggiungi crimine
            </button>
          </div>

          <div className="flex justify-end gap-2 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="bg-gray-600 hover:bg-gray-700 px-4 py-2 rounded-md text-sm font-medium"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50"
            >
              {isLoading ? 'Creazione...' : 'Crea Criminale'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const UserModal = ({ onClose, onRefresh }) => {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    role: 'user'
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      await axios.post(`${API}/users`, formData);
      onRefresh();
      onClose();
    } catch (error) {
      console.error('Error creating user:', error);
      alert('Errore nella creazione dell\'utente');
    }
    setIsLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 p-6 rounded-lg max-w-md w-full mx-4">
        <h3 className="text-lg font-semibold mb-4">Aggiungi Utente</h3>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Username</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.username}
                onChange={(e) => setFormData({...formData, username: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Password</label>
              <input
                type="password"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.password}
                onChange={(e) => setFormData({...formData, password: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Ruolo</label>
              <select
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.role}
                onChange={(e) => setFormData({...formData, role: e.target.value})}
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
                <option value="*">Super Admin (*)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="bg-gray-600 hover:bg-gray-700 px-4 py-2 rounded-md text-sm font-medium"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50"
            >
              {isLoading ? 'Creazione...' : 'Crea Utente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const OrganizationModal = ({ onClose, onRefresh }) => {
  const [formData, setFormData] = useState({
    nome: '',
    descrizione: ''
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const submitData = {
        nome: formData.nome,
        descrizione: formData.descrizione || null
      };
      await axios.post(`${API}/organizations`, submitData);
      onRefresh();
      onClose();
    } catch (error) {
      console.error('Error creating organization:', error);
      alert('Errore nella creazione dell\'organizzazione');
    }
    setIsLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 p-6 rounded-lg max-w-md w-full mx-4">
        <h3 className="text-lg font-semibold mb-4">Aggiungi Organizzazione</h3>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Nome Organizzazione</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.nome}
                onChange={(e) => setFormData({...formData, nome: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Descrizione</label>
              <textarea
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                rows="3"
                value={formData.descrizione}
                onChange={(e) => setFormData({...formData, descrizione: e.target.value})}
                placeholder="Descrizione dell'organizzazione (opzionale)"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="bg-gray-600 hover:bg-gray-700 px-4 py-2 rounded-md text-sm font-medium"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50"
            >
              {isLoading ? 'Creazione...' : 'Crea Organizzazione'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const TaskModal = ({ onClose, onRefresh }) => {
  const [formData, setFormData] = useState({
    titolo: '',
    descrizione: '',
    assegnato_a: ''
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const submitData = {
        titolo: formData.titolo,
        descrizione: formData.descrizione || null,
        assegnato_a: formData.assegnato_a || null
      };
      await axios.post(`${API}/tasks`, submitData);
      onRefresh();
      onClose();
    } catch (error) {
      console.error('Error creating task:', error);
      alert('Errore nella creazione del task');
    }
    setIsLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 p-6 rounded-lg max-w-md w-full mx-4">
        <h3 className="text-lg font-semibold mb-4">Aggiungi Task</h3>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Titolo Task</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.titolo}
                onChange={(e) => setFormData({...formData, titolo: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Descrizione</label>
              <textarea
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                rows="3"
                value={formData.descrizione}
                onChange={(e) => setFormData({...formData, descrizione: e.target.value})}
                placeholder="Descrizione del task (opzionale)"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="bg-gray-600 hover:bg-gray-700 px-4 py-2 rounded-md text-sm font-medium"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50"
            >
              {isLoading ? 'Creazione...' : 'Crea Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Edit Modals
const EditCriminalModal = ({ criminal, onClose, organizations, onRefresh }) => {
  const [formData, setFormData] = useState({
    nome: criminal.nome,
    crimini: criminal.crimini,
    data_evento: new Date(criminal.data_evento).toISOString().split('T')[0],
    caso_criminale: criminal.caso_criminale,
    livello_pericolosita: criminal.livello_pericolosita,
    organizzazione_id: criminal.organizzazione_id || ''
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const submitData = {
        ...formData,
        crimini: formData.crimini.filter(c => c.trim() !== ''),
        data_evento: new Date(formData.data_evento).toISOString(),
        organizzazione_id: formData.organizzazione_id || null
      };
      
      await axios.put(`${API}/criminals/${criminal.id}`, submitData);
      onRefresh();
      onClose();
    } catch (error) {
      console.error('Error updating criminal:', error);
      alert('Errore nella modifica del criminale');
    }
    setIsLoading(false);
  };

  const addCrimeField = () => {
    setFormData({...formData, crimini: [...formData.crimini, '']});
  };

  const updateCrime = (index, value) => {
    const newCrimini = [...formData.crimini];
    newCrimini[index] = value;
    setFormData({...formData, crimini: newCrimini});
  };

  const removeCrime = (index) => {
    const newCrimini = formData.crimini.filter((_, i) => i !== index);
    setFormData({...formData, crimini: newCrimini});
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 p-6 rounded-lg max-w-2xl w-full mx-4 max-h-96 overflow-y-auto">
        <h3 className="text-lg font-semibold mb-4">Modifica Criminale</h3>
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Nome</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.nome}
                onChange={(e) => setFormData({...formData, nome: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Caso Criminale</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.caso_criminale}
                onChange={(e) => setFormData({...formData, caso_criminale: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Data Evento</label>
              <input
                type="date"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.data_evento}
                onChange={(e) => setFormData({...formData, data_evento: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Livello Pericolosità</label>
              <select
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.livello_pericolosita}
                onChange={(e) => setFormData({...formData, livello_pericolosita: e.target.value})}
              >
                <option value="non_pericoloso">Non Pericoloso</option>
                <option value="pericoloso">Pericoloso</option>
              </select>
            </div>
          </div>
          
          <div className="mt-4">
            <label className="block text-sm font-medium mb-2">Organizzazione</label>
            <select
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
              value={formData.organizzazione_id}
              onChange={(e) => setFormData({...formData, organizzazione_id: e.target.value})}
            >
              <option value="">Nessuna Organizzazione</option>
              {organizations.map(org => (
                <option key={org.id} value={org.id}>{org.nome}</option>
              ))}
            </select>
          </div>

          <div className="mt-4">
            <label className="block text-sm font-medium mb-2">Crimini</label>
            {formData.crimini.map((crimine, index) => (
              <div key={index} className="flex gap-2 mb-2">
                <input
                  type="text"
                  className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                  value={crimine}
                  onChange={(e) => updateCrime(index, e.target.value)}
                  placeholder="Nome del crimine"
                />
                {formData.crimini.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeCrime(index)}
                    className="px-3 py-2 bg-red-600 hover:bg-red-700 rounded-md"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={addCrimeField}
              className="text-blue-400 hover:text-blue-300 text-sm"
            >
              + Aggiungi crimine
            </button>
          </div>

          <div className="flex justify-end gap-2 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="bg-gray-600 hover:bg-gray-700 px-4 py-2 rounded-md text-sm font-medium"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50"
            >
              {isLoading ? 'Aggiornamento...' : 'Aggiorna Criminale'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const EditOrganizationModal = ({ organization, onClose, onRefresh }) => {
  const [formData, setFormData] = useState({
    nome: organization.nome,
    descrizione: organization.descrizione || ''
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const submitData = {
        nome: formData.nome,
        descrizione: formData.descrizione || null
      };
      await axios.put(`${API}/organizations/${organization.id}`, submitData);
      onRefresh();
      onClose();
    } catch (error) {
      console.error('Error updating organization:', error);
      alert('Errore nella modifica dell\'organizzazione');
    }
    setIsLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 p-6 rounded-lg max-w-md w-full mx-4">
        <h3 className="text-lg font-semibold mb-4">Modifica Organizzazione</h3>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Nome Organizzazione</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.nome}
                onChange={(e) => setFormData({...formData, nome: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Descrizione</label>
              <textarea
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                rows="3"
                value={formData.descrizione}
                onChange={(e) => setFormData({...formData, descrizione: e.target.value})}
                placeholder="Descrizione dell'organizzazione (opzionale)"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="bg-gray-600 hover:bg-gray-700 px-4 py-2 rounded-md text-sm font-medium"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50"
            >
              {isLoading ? 'Aggiornamento...' : 'Aggiorna Organizzazione'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const EditTaskModal = ({ task, onClose, onRefresh }) => {
  const [formData, setFormData] = useState({
    titolo: task.titolo,
    descrizione: task.descrizione || '',
    status: task.status
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const submitData = {
        titolo: formData.titolo,
        descrizione: formData.descrizione || null,
        status: formData.status
      };
      await axios.put(`${API}/tasks/${task.id}`, submitData);
      onRefresh();
      onClose();
    } catch (error) {
      console.error('Error updating task:', error);
      alert('Errore nella modifica del task');
    }
    setIsLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 p-6 rounded-lg max-w-md w-full mx-4">
        <h3 className="text-lg font-semibold mb-4">Modifica Task</h3>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Titolo Task</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.titolo}
                onChange={(e) => setFormData({...formData, titolo: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Descrizione</label>
              <textarea
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                rows="3"
                value={formData.descrizione}
                onChange={(e) => setFormData({...formData, descrizione: e.target.value})}
                placeholder="Descrizione del task (opzionale)"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Status</label>
              <select
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                value={formData.status}
                onChange={(e) => setFormData({...formData, status: e.target.value})}
              >
                <option value="todo">Da fare</option>
                <option value="in_progress">In corso</option>
                <option value="completed">Completati</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="bg-gray-600 hover:bg-gray-700 px-4 py-2 rounded-md text-sm font-medium"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50"
            >
              {isLoading ? 'Aggiornamento...' : 'Aggiorna Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Main App Component
function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

const AppContent = () => {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  if (user?.role === 'admin' || user?.role === '*') {
    return <AdminDashboard />;
  }

  return <UserDashboard />;
};

export default App;