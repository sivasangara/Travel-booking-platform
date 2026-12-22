/**
 * Complete Registry of all 28 Indian States and 8 Union Territories
 * Structured for dynamic dropdowns, catalog filtering, and regional discovery.
 */
window.BV_STATES = [
  // NORTH INDIA (6 States)
  { code: 'HP', name: 'Himachal Pradesh', type: 'state', region: 'north', capital: 'Shimla', hubs: ['Manali', 'Shimla', 'Dharamshala'] },
  { code: 'PB', name: 'Punjab', type: 'state', region: 'north', capital: 'Chandigarh', hubs: ['Amritsar', 'Patiala'] },
  { code: 'HR', name: 'Haryana', type: 'state', region: 'north', capital: 'Chandigarh', hubs: ['Kurukshetra', 'Gurugram'] },
  { code: 'UK', name: 'Uttarakhand', type: 'state', region: 'north', capital: 'Dehradun', hubs: ['Rishikesh', 'Haridwar', 'Nainital', 'Mussoorie'] },
  { code: 'UP', name: 'Uttar Pradesh', type: 'state', region: 'north', capital: 'Lucknow', hubs: ['Agra', 'Varanasi', 'Ayodhya', 'Lucknow'] },
  { code: 'RJ', name: 'Rajasthan', type: 'state', region: 'north', capital: 'Jaipur', hubs: ['Jaipur', 'Udaipur', 'Jaisalmer', 'Jodhpur'] },

  // SOUTH INDIA (5 States)
  { code: 'TN', name: 'Tamil Nadu', type: 'state', region: 'south', capital: 'Chennai', hubs: ['Chennai', 'Mahabalipuram', 'Ooty', 'Kodaikanal', 'Kanyakumari', 'Rameswaram', 'Madurai', 'Thanjavur', 'Coimbatore'] },
  { code: 'KL', name: 'Kerala', type: 'state', region: 'south', capital: 'Thiruvananthapuram', hubs: ['Munnar', 'Alleppey', 'Kochi', 'Wayanad'] },
  { code: 'KA', name: 'Karnataka', type: 'state', region: 'south', capital: 'Bengaluru', hubs: ['Mysuru', 'Hampi', 'Coorg', 'Bengaluru'] },
  { code: 'TG', name: 'Telangana', type: 'state', region: 'south', capital: 'Hyderabad', hubs: ['Hyderabad', 'Warangal'] },
  { code: 'AP', name: 'Andhra Pradesh', type: 'state', region: 'south', capital: 'Amaravati', hubs: ['Visakhapatnam', 'Tirupati', 'Vijayawada'] },

  // EAST INDIA (4 States)
  { code: 'WB', name: 'West Bengal', type: 'state', region: 'east', capital: 'Kolkata', hubs: ['Kolkata', 'Darjeeling', 'Sundarbans'] },
  { code: 'OD', name: 'Odisha', type: 'state', region: 'east', capital: 'Bhubaneswar', hubs: ['Puri', 'Bhubaneswar', 'Konark'] },
  { code: 'BR', name: 'Bihar', type: 'state', region: 'east', capital: 'Patna', hubs: ['Bodh Gaya', 'Nalanda', 'Patna'] },
  { code: 'JH', name: 'Jharkhand', type: 'state', region: 'east', capital: 'Ranchi', hubs: ['Ranchi', 'Deoghar', 'Netarhat'] },

  // WEST INDIA (3 States)
  { code: 'MH', name: 'Maharashtra', type: 'state', region: 'west', capital: 'Mumbai', hubs: ['Mumbai', 'Lonavala', 'Mahabaleshwar', 'Ajanta', 'Ellora'] },
  { code: 'GA', name: 'Goa', type: 'state', region: 'west', capital: 'Panaji', hubs: ['North Goa', 'South Goa', 'Panaji'] },
  { code: 'GJ', name: 'Gujarat', type: 'state', region: 'west', capital: 'Gandhinagar', hubs: ['Rann of Kutch', 'Ahmedabad', 'Dwarka', 'Somnath'] },

  // CENTRAL INDIA (2 States)
  { code: 'MP', name: 'Madhya Pradesh', type: 'state', region: 'central', capital: 'Bhopal', hubs: ['Bhopal', 'Indore', 'Khajuraho', 'Orchha', 'Pachmarhi', 'Kanha', 'Bandhavgarh'] },
  { code: 'CG', name: 'Chhattisgarh', type: 'state', region: 'central', capital: 'Raipur', hubs: ['Raipur', 'Chitrakote', 'Jagdalpur'] },

  // NORTHEAST INDIA (8 States)
  { code: 'AS', name: 'Assam', type: 'state', region: 'northeast', capital: 'Dispur', hubs: ['Kaziranga', 'Guwahati', 'Majuli'] },
  { code: 'ML', name: 'Meghalaya', type: 'state', region: 'northeast', capital: 'Shillong', hubs: ['Shillong', 'Cherrapunji', 'Dawki'] },
  { code: 'SK', name: 'Sikkim', type: 'state', region: 'northeast', capital: 'Gangtok', hubs: ['Gangtok', 'Pelling', 'Lachung'] },
  { code: 'AR', name: 'Arunachal Pradesh', type: 'state', region: 'northeast', capital: 'Itanagar', hubs: ['Tawang', 'Ziro'] },
  { code: 'MN', name: 'Manipur', type: 'state', region: 'northeast', capital: 'Imphal', hubs: ['Imphal', 'Loktak Lake'] },
  { code: 'MZ', name: 'Mizoram', type: 'state', region: 'northeast', capital: 'Aizawl', hubs: ['Aizawl', 'Reiek'] },
  { code: 'NL', name: 'Nagaland', type: 'state', region: 'northeast', capital: 'Kohima', hubs: ['Kohima', 'Dzükou Valley'] },
  { code: 'TR', name: 'Tripura', type: 'state', region: 'northeast', capital: 'Agartala', hubs: ['Agartala', 'Ujjayanta Palace'] },

  // UNION TERRITORIES (8 UTs)
  { code: 'AN', name: 'Andaman and Nicobar Islands', type: 'ut', region: 'ut', capital: 'Sri Vijaya Puram', hubs: ['Havelock Island', 'Port Blair', 'Neil Island'] },
  { code: 'LD', name: 'Lakshadweep', type: 'ut', region: 'ut', capital: 'Kavaratti', hubs: ['Agatti', 'Bangaram', 'Kavaratti'] },
  { code: 'PY', name: 'Puducherry', type: 'ut', region: 'ut', capital: 'Puducherry', hubs: ['White Town', 'Auroville', 'Karaikal'] },
  { code: 'DL', name: 'Delhi', type: 'ut', region: 'ut', capital: 'New Delhi', hubs: ['New Delhi', 'Old Delhi', 'Qutub Minar'] },
  { code: 'CH', name: 'Chandigarh', type: 'ut', region: 'ut', capital: 'Chandigarh', hubs: ['Rock Garden', 'Sukhna Lake'] },
  { code: 'LA', name: 'Ladakh', type: 'ut', region: 'ut', capital: 'Leh', hubs: ['Leh', 'Pangong Lake', 'Nubra Valley'] },
  { code: 'JK', name: 'Jammu and Kashmir', type: 'ut', region: 'ut', capital: 'Srinagar / Jammu', hubs: ['Srinagar', 'Gulmarg', 'Pahalgam', 'Jammu'] },
  { code: 'DN', name: 'Dadra and Nagar Haveli and Daman and Diu', type: 'ut', region: 'ut', capital: 'Daman', hubs: ['Daman', 'Diu', 'Silvassa'] }
];
