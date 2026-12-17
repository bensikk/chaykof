import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import Header from './components/Header';
import Footer from './components/Footer';
import OrdersOnly from './components/OrdersOnly';
import Home from './pages/Home';
import Menu from './pages/Menu';
import AdminPanel from './pages/AdminPanel';
import ManagerPanel from './pages/ManagerPanel';
import Login from './pages/Login';
import Register from './pages/Register';
import Cart from './pages/Cart';
import MyOrders from './pages/MyOrders';
import Feedback from './pages/Feedback';
import './App.css';

function App() {
  return (
    <Router>
      <AuthProvider>
        <CartProvider>
          <div className="app">
            <Header />
            <main className="main-content">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/menu" element={<Menu />} />
                <Route path="/admin" element={<AdminPanel />} />
                <Route path="/manager" element={<ManagerPanel />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<OrdersOnly><Register /></OrdersOnly>} />
                <Route path="/cart" element={<OrdersOnly><Cart /></OrdersOnly>} />
                <Route path="/orders" element={<OrdersOnly><MyOrders /></OrdersOnly>} />
                <Route path="/feedback" element={<Feedback />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </CartProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
