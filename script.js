// ==================== ГЛОБАЛДЫ ====================
let currentUser = null;
let hotels = [];
let destinations = [];

// ==================== DOM ЖҮКТЕЛГЕНДЕ ====================
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    loadHotels();
    loadDestinations();
    
    const searchBtn = document.getElementById('searchBtn');
    if (searchBtn) searchBtn.addEventListener('click', searchHotels);
    
    const minPrice = document.getElementById('minPrice');
    const maxPrice = document.getElementById('maxPrice');
    if (minPrice && maxPrice) {
        minPrice.addEventListener('input', () => searchHotels());
        maxPrice.addEventListener('input', () => searchHotels());
    }
    
    const loginForm = document.getElementById('loginForm');
    if (loginForm) loginForm.addEventListener('submit', handleLogin);
    
    const registerForm = document.getElementById('registerForm');
    if (registerForm) registerForm.addEventListener('submit', handleRegister);
    
    const bookingForm = document.getElementById('bookingForm');
    if (bookingForm) bookingForm.addEventListener('submit', handleBooking);
    
    const tourForm = document.getElementById('tourBookingForm');
    if (tourForm) tourForm.addEventListener('submit', handleTourBooking);
    
    const closeBtns = document.querySelectorAll('.close');
    closeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById('bookingModal').style.display = 'none';
            document.getElementById('tourBookingModal').style.display = 'none';
            document.getElementById('destinationModal').style.display = 'none';
            document.body.style.overflow = 'auto';
        });
    });
    
    const hamburger = document.querySelector('.hamburger');
    if (hamburger) {
        hamburger.addEventListener('click', () => {
            const menu = document.querySelector('.nav-menu');
            if (menu) menu.style.display = menu.style.display === 'flex' ? 'none' : 'flex';
        });
    }
});

// ==================== КӨМЕКШІ ====================
function showNotification(message, type = 'info') {
    const div = document.createElement('div');
    div.className = `alert alert-${type}`;
    div.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i> ${message}`;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 3000);
}

function generateStars(rating) {
    const full = Math.floor(rating);
    const half = rating % 1 >= 0.5;
    const empty = 5 - full - (half ? 1 : 0);
    return `${'<i class="fas fa-star"></i>'.repeat(full)}${half ? '<i class="fas fa-star-half-alt"></i>' : ''}${'<i class="far fa-star"></i>'.repeat(empty)}`;
}

// ==================== АУТЕНТИФИКАЦИЯ ====================
async function checkAuth() {
    try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
            currentUser = await res.json();
            const navAuth = document.getElementById('navAuth');
            if (navAuth) {
                navAuth.innerHTML = `
                    <span class="user-name"><i class="fas fa-user-circle"></i> ${currentUser.name}</span>
                    <button class="btn-logout" onclick="logout()"><i class="fas fa-sign-out-alt"></i> Шығу</button>
                `;
            }
            if (currentUser.role === 'admin') {
                const navMenu = document.querySelector('.nav-menu');
                if (navMenu && !document.querySelector('.nav-menu a[href="/admin"]')) {
                    const adminLi = document.createElement('li');
                    adminLi.innerHTML = '<a href="/admin"><i class="fas fa-crown"></i> Админ</a>';
                    navMenu.appendChild(adminLi);
                }
            }
        }
    } catch (error) {
        console.error('Auth error:', error);
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (res.ok) {
            currentUser = data.user;
            showNotification('Кіру сәтті!', 'success');
            setTimeout(() => window.location.href = '/', 1000);
        } else {
            showNotification(data.message, 'error');
        }
    } catch (error) {
        showNotification('Сервер қатесі', 'error');
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('name').value;
    const email = document.getElementById('email').value;
    const phone = document.getElementById('phone').value;
    const password = document.getElementById('password').value;
    const confirm = document.getElementById('confirmPassword').value;
    
    if (password !== confirm) {
        showNotification('Құпия сөздер сәйкес емес', 'error');
        return;
    }
    
    try {
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, phone, password })
        });
        const data = await res.json();
        if (res.ok) {
            showNotification('Тіркелу сәтті!', 'success');
            setTimeout(() => window.location.href = '/login', 1000);
        } else {
            showNotification(data.message, 'error');
        }
    } catch (error) {
        showNotification('Сервер қатесі', 'error');
    }
}

async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
}

// ==================== АРТЫҚШЫЛЫҚТАР ====================
function showFeatureDetails(type) {
    let title = '';
    let description = '';
    let details = '';
    
    if (type === 'hotels') {
        title = '🏨 Қонақүйлер';
        description = 'Бүкіл Қазақстан бойынша ең үздік қонақүйлер';
        details = `
            <div style="margin-top: 20px;">
                <p><strong>📍 География:</strong> Алматы, Астана, Шымкент, Қарағанды, Ақтау, Атырау және басқа қалалар</p>
                <p><strong>⭐ Категориялар:</strong> 5 жұлдызды люкс қонақүйлерден бастап, бюджеттік хостелдарға дейін</p>
                <p><strong>🎁 Бонустар:</strong> Брондаған әрбір қонақүй үшін жинақ бонустары</p>
                <p><strong>✅ Тексерілген:</strong> Барлық қонақүйлер біздің командамен тексерілген</p>
            </div>
        `;
    } else if (type === 'prices') {
        title = '💰 Ең жақсы бағалар';
        description = 'Тура брондау артықшылықтары';
        details = `
            <div style="margin-top: 20px;">
                <p><strong>🏷️ Ең төмен баға кепілдігі:</strong> Басқа сайттардан арзан баға тапсаңыз, айырмашылықты қайтарамыз</p>
                <p><strong>🎯 Арнайы ұсыныстар:</strong> Тек біздің клиенттерге арналған жеңілдіктер</p>
                <p><strong>📊 Баға мониторингі:</strong> Ең тиімді бағаны табуға көмектесеміз</p>
                <p><strong>🎓 Студенттік жеңілдіктер:</strong> Студенттерге қосымша 10% жеңілдік</p>
            </div>
        `;
    } else if (type === 'support') {
        title = '🎧 24/7 Қолдау';
        description = 'Кез келген уақытта көмек';
        details = `
            <div style="margin-top: 20px;">
                <p><strong>📞 Байланыс:</strong> +7 (700) 720-09-11</p>
                <p><strong>✉️ Email:</strong> msynzyrbajly@gmail.com</p>
                <p><strong>💬 Онлайн чат:</strong> Сайтта 24/7 қолдау қызметі</p>
                <p><strong>🕐 Жауап беру уақыты:</strong> Орташа есеппен 2 минут</p>
            </div>
        `;
    }
    
    const modal = document.getElementById('featureModal');
    const content = document.getElementById('featureDetails');
    
    content.innerHTML = `
        <span class="close" onclick="closeFeatureModal()">&times;</span>
        <h2 style="color: var(--primary); margin-bottom: 16px;">${title}</h2>
        <p style="color: var(--secondary); margin-bottom: 20px; font-size: 1.1rem;">${description}</p>
        ${details}
        <button class="btn-submit" style="margin-top: 24px;" onclick="closeFeatureModal()">Жабу</button>
    `;
    
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

function closeFeatureModal() {
    const modal = document.getElementById('featureModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
    }
}

// ==================== ҚОНАҚҮЙЛЕР ====================
async function loadHotels() {
    try {
        const res = await fetch('/api/hotels');
        hotels = await res.json();
        displayHotels(hotels);
    } catch (error) {
        console.error('Hotels error:', error);
    }
}

function displayHotels(hotelsList) {
    const grid = document.getElementById('hotelsGrid');
    if (!grid) return;
    
    if (!hotelsList || hotelsList.length === 0) {
        grid.innerHTML = '<div style="text-align:center; padding:40px;">Қонақүйлер табылмады</div>';
        return;
    }
    
    grid.innerHTML = hotelsList.map(hotel => `
        <div class="hotel-card">
            <img src="${hotel.image || 'https://via.placeholder.com/400x250?text=No+Image'}" alt="${hotel.name}" onerror="this.src='https://via.placeholder.com/400x250?text=No+Image'">
            <div class="hotel-info">
                <h3>${hotel.name}</h3>
                <p><i class="fas fa-map-marker-alt"></i> ${hotel.location}</p>
                <div class="rating">${generateStars(hotel.rating)} <span>${hotel.rating}</span></div>
                <div class="card-footer">
                    <div class="price">${hotel.price?.toLocaleString()} ₸<span>/түн</span></div>
                    <button class="btn-book" onclick="openBookingModal(${hotel.id})">Брондау</button>
                </div>
            </div>
        </div>
    `).join('');
}

async function searchHotels() {
    const search = document.getElementById('searchInput')?.value || '';
    const minPrice = document.getElementById('minPrice')?.value || '';
    const maxPrice = document.getElementById('maxPrice')?.value || '';
    
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (minPrice) params.append('minPrice', minPrice);
    if (maxPrice) params.append('maxPrice', maxPrice);
    
    try {
        const res = await fetch(`/api/hotels?${params}`);
        const filtered = await res.json();
        displayHotels(filtered);
    } catch (error) {
        console.error('Search error:', error);
    }
}

function openBookingModal(hotelId) {
    if (!currentUser) {
        showNotification('Алдымен кіріңіз', 'info');
        setTimeout(() => window.location.href = '/login', 1000);
        return;
    }
    const hotel = hotels.find(h => h.id === hotelId);
    if (!hotel) return;
    
    document.getElementById('bookingHotelId').value = hotelId;
    document.getElementById('bookingHotelName').value = hotel.name;
    document.getElementById('bookingModal').style.display = 'block';
    document.body.style.overflow = 'hidden';
}

async function handleBooking(e) {
    e.preventDefault();
    const hotelId = document.getElementById('bookingHotelId').value;
    const checkIn = document.getElementById('checkIn').value;
    const checkOut = document.getElementById('checkOut').value;
    const guests = document.getElementById('guests').value;
    const special = document.getElementById('specialRequests').value;
    
    if (!checkIn || !checkOut) {
        showNotification('Кіру және шығу күндерін таңдаңыз', 'error');
        return;
    }
    
    const hotel = hotels.find(h => h.id == hotelId);
    const nights = Math.ceil((new Date(checkOut) - new Date(checkIn)) / (1000*60*60*24));
    const total = hotel.price * nights;
    
    try {
        const res = await fetch('/api/bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hotelId, checkIn, checkOut, guests, totalPrice: total, specialRequests: special })
        });
        const data = await res.json();
        if (res.ok) {
            showNotification(`Брондау сәтті! Нөмір: ${data.bookingNumber}`, 'success');
            document.getElementById('bookingModal').style.display = 'none';
            document.body.style.overflow = 'auto';
            document.getElementById('bookingForm').reset();
        } else {
            showNotification(data.message || 'Қате орын алды', 'error');
        }
    } catch (error) {
        showNotification('Сервер қатесі', 'error');
    }
}

// ==================== БАҒЫТТАР ====================
async function loadDestinations() {
    try {
        const res = await fetch('/api/destinations');
        destinations = await res.json();
        displayDestinations(destinations);
    } catch (error) {
        console.error('Destinations error:', error);
    }
}

function displayDestinations(destinationsList) {
    const grid = document.getElementById('destinationsGrid');
    if (!grid) return;
    
    if (!destinationsList || destinationsList.length === 0) {
        grid.innerHTML = '<div style="text-align:center; padding:40px;">Бағыттар табылмады</div>';
        return;
    }
    
    grid.innerHTML = destinationsList.map(dest => `
        <div class="destination-card" onclick="showDestinationDetails(${dest.id})">
            <img src="${dest.image || 'https://via.placeholder.com/400x300?text=No+Image'}" alt="${dest.name}" onerror="this.src='https://via.placeholder.com/400x300?text=No+Image'">
            <div class="destination-info">
                <h3>${dest.name}</h3>
                <p><i class="fas fa-map-marker-alt"></i> ${dest.location}</p>
                <div class="rating">${generateStars(dest.rating)} <span>${dest.rating}</span></div>
                <div class="card-footer">
                    <div class="price">${dest.price?.toLocaleString()} ₸</div>
                    <button class="btn-book-tour" onclick="event.stopPropagation(); openTourModal(${dest.id}, '${dest.name}', ${dest.price})">Сапарға жазылу</button>
                </div>
            </div>
        </div>
    `).join('');
}

function showDestinationDetails(id) {
    const dest = destinations.find(d => d.id === id);
    if (!dest) return;
    
    const modal = document.getElementById('destinationModal');
    const content = document.getElementById('destinationDetails');
    content.innerHTML = `
        <span class="close" onclick="document.getElementById('destinationModal').style.display='none'">&times;</span>
        <h2>${dest.name}</h2>
        <img src="${dest.image}" style="width:100%; border-radius:12px; margin:16px 0;">
        <p><strong>📍 Орналасқан жері:</strong> ${dest.location}</p>
        <p><strong>📖 Сипаттамасы:</strong> ${dest.description}</p>
        <p><strong>⭐ Рейтингі:</strong> ${dest.rating}/5</p>
        <p><strong>💰 Бағасы:</strong> ${dest.price?.toLocaleString()} ₸</p>
        <button class="btn-submit" style="margin-top:20px;" onclick="document.getElementById('destinationModal').style.display='none'; openTourModal(${dest.id}, '${dest.name}', ${dest.price})">Сапарға жазылу</button>
    `;
    modal.style.display = 'block';
}

function openTourModal(id, name, price) {
    if (!currentUser) {
        showNotification('Алдымен кіріңіз', 'info');
        setTimeout(() => window.location.href = '/login', 1000);
        return;
    }
    document.getElementById('tourDestinationId').value = id;
    document.getElementById('tourDestinationName').value = name;
    document.getElementById('tourPrice').value = price;
    document.getElementById('tourBookingModal').style.display = 'block';
    document.body.style.overflow = 'hidden';
}

async function handleTourBooking(e) {
    e.preventDefault();
    const destinationId = document.getElementById('tourDestinationId').value;
    const tourDate = document.getElementById('tourDate').value;
    const guests = document.getElementById('tourGuests').value;
    const special = document.getElementById('tourSpecialRequests').value;
    const price = document.getElementById('tourPrice').value;
    
    if (!tourDate) {
        showNotification('Сапар күнін таңдаңыз', 'error');
        return;
    }
    
    const total = price * guests;
    
    try {
        const res = await fetch('/api/tour-bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ destinationId, tourDate, guests, totalPrice: total, specialRequests: special })
        });
        const data = await res.json();
        if (res.ok) {
            showNotification(`Сапарға жазылу сәтті! Нөмір: ${data.bookingNumber}`, 'success');
            document.getElementById('tourBookingModal').style.display = 'none';
            document.body.style.overflow = 'auto';
            document.getElementById('tourBookingForm').reset();
        } else {
            showNotification(data.message || 'Қате орын алды', 'error');
        }
    } catch (error) {
        showNotification('Сервер қатесі', 'error');
    }
}

// ==================== ПРОФИЛЬ ====================
async function loadProfile() {
    if (!currentUser) return;
    document.getElementById('profileName').textContent = currentUser.name;
    document.getElementById('profileEmail').textContent = currentUser.email;
    
    try {
        const [bookingsRes, toursRes] = await Promise.all([
            fetch('/api/user/bookings'),
            fetch('/api/user/tour-bookings')
        ]);
        const bookings = await bookingsRes.json();
        const tours = await toursRes.json();
        
        document.getElementById('hotelCount').textContent = bookings.length;
        document.getElementById('tourCount').textContent = tours.length;
        
        displayProfileBookings(bookings, tours);
    } catch (error) {
        console.error('Profile error:', error);
    }
}

function displayProfileBookings(bookings, tours) {
    const hotelList = document.getElementById('hotelBookingsList');
    const tourList = document.getElementById('tourBookingsList');
    
    if (hotelList) {
        if (bookings.length === 0) {
            hotelList.innerHTML = '<div style="text-align:center; padding:40px;">Әзірге брондаулар жоқ</div>';
        } else {
            hotelList.innerHTML = bookings.map(b => `
                <div class="booking-item">
                    <div class="booking-info">
                        <strong>🏨 ${b.hotel_name}</strong><br>
                        <small><i class="fas fa-calendar"></i> ${b.check_in} → ${b.check_out}</small><br>
                        <small><i class="fas fa-users"></i> ${b.guests} қонақ</small>
                    </div>
                    <div>
                        <span class="booking-status status-${b.status}">${b.status === 'confirmed' ? 'РАСТАЛДЫ' : b.status === 'cancelled' ? 'БАС ТАРТЫЛДЫ' : 'КҮТІЛУДЕ'}</span>
                        <div class="booking-price">${(b.total_price || 0).toLocaleString()} ₸</div>
                    </div>
                </div>
            `).join('');
        }
    }
    
    if (tourList) {
        if (tours.length === 0) {
            tourList.innerHTML = '<div style="text-align:center; padding:40px;">Әзірге сапарға жазылулар жоқ</div>';
        } else {
            tourList.innerHTML = tours.map(t => `
                <div class="booking-item">
                    <div class="booking-info">
                        <strong>🗺️ ${t.destination_name}</strong><br>
                        <small><i class="fas fa-calendar"></i> ${t.tour_date}</small><br>
                        <small><i class="fas fa-users"></i> ${t.guests} адам</small>
                    </div>
                    <div>
                        <span class="booking-status status-${t.status}">${t.status === 'confirmed' ? 'РАСТАЛДЫ' : t.status === 'cancelled' ? 'БАС ТАРТЫЛДЫ' : 'КҮТІЛУДЕ'}</span>
                        <div class="booking-price">${(t.total_price || 0).toLocaleString()} ₸</div>
                    </div>
                </div>
            `).join('');
        }
    }
}

function showTab(tab) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(`${tab}Tab`).classList.add('active');
    document.querySelector(`.tab-btn[onclick="showTab('${tab}')"]`).classList.add('active');
}