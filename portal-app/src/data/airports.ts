// Airports for the "Preferred airport" field: the main hubs families fly through, plus the airfields
// private aviation uses (marked private). Curated, not exhaustive: the field still takes anything typed.
// Each entry: IATA code, airport name, city, country, and whether it is mainly a private-aviation airfield.

export interface Airport { code: string; name: string; city: string; country: string; private?: boolean }

const A = (code: string, name: string, city: string, country: string, priv = false): Airport => ({ code, name, city, country, ...(priv ? { private: true } : {}) });

export const AIRPORTS: Airport[] = [
  // United Kingdom, Ireland and the Crown Dependencies
  A('LHR', 'Heathrow', 'London', 'United Kingdom'), A('LGW', 'Gatwick', 'London', 'United Kingdom'), A('LCY', 'London City', 'London', 'United Kingdom'),
  A('STN', 'Stansted', 'London', 'United Kingdom'), A('LTN', 'Luton', 'London', 'United Kingdom'), A('SEN', 'Southend', 'London', 'United Kingdom'),
  A('FAB', 'Farnborough', 'Farnborough', 'United Kingdom', true), A('BQH', 'Biggin Hill', 'London', 'United Kingdom', true), A('OXF', 'Oxford', 'Oxford', 'United Kingdom', true),
  A('CBG', 'Cambridge', 'Cambridge', 'United Kingdom', true), A('MAN', 'Manchester', 'Manchester', 'United Kingdom'), A('BHX', 'Birmingham', 'Birmingham', 'United Kingdom'),
  A('EDI', 'Edinburgh', 'Edinburgh', 'United Kingdom'), A('GLA', 'Glasgow', 'Glasgow', 'United Kingdom'), A('ABZ', 'Aberdeen', 'Aberdeen', 'United Kingdom'),
  A('INV', 'Inverness', 'Inverness', 'United Kingdom'), A('BRS', 'Bristol', 'Bristol', 'United Kingdom'), A('NCL', 'Newcastle', 'Newcastle', 'United Kingdom'),
  A('LBA', 'Leeds Bradford', 'Leeds', 'United Kingdom'), A('LPL', 'Liverpool John Lennon', 'Liverpool', 'United Kingdom'), A('EMA', 'East Midlands', 'Nottingham', 'United Kingdom'),
  A('SOU', 'Southampton', 'Southampton', 'United Kingdom'), A('EXT', 'Exeter', 'Exeter', 'United Kingdom'), A('NWI', 'Norwich', 'Norwich', 'United Kingdom'),
  A('CWL', 'Cardiff', 'Cardiff', 'United Kingdom'), A('BFS', 'Belfast International', 'Belfast', 'United Kingdom'), A('BHD', 'George Best Belfast City', 'Belfast', 'United Kingdom'),
  A('JER', 'Jersey', 'St Helier', 'Jersey'), A('GCI', 'Guernsey', 'St Peter Port', 'Guernsey'), A('IOM', 'Isle of Man', 'Douglas', 'Isle of Man'),
  A('DUB', 'Dublin', 'Dublin', 'Ireland'), A('SNN', 'Shannon', 'Shannon', 'Ireland'), A('ORK', 'Cork', 'Cork', 'Ireland'),
  // France and Monaco
  A('CDG', 'Charles de Gaulle', 'Paris', 'France'), A('ORY', 'Orly', 'Paris', 'France'), A('LBG', 'Le Bourget', 'Paris', 'France', true),
  A('NCE', 'Nice Côte d’Azur', 'Nice', 'France'), A('CEQ', 'Cannes Mandelieu', 'Cannes', 'France', true), A('MCM', 'Monaco Heliport', 'Monaco', 'Monaco', true),
  A('MRS', 'Marseille Provence', 'Marseille', 'France'), A('LYS', 'Lyon Saint-Exupéry', 'Lyon', 'France'), A('BOD', 'Bordeaux', 'Bordeaux', 'France'),
  A('TLS', 'Toulouse', 'Toulouse', 'France'), A('CMF', 'Chambéry', 'Chambéry', 'France'), A('BIQ', 'Biarritz', 'Biarritz', 'France'),
  A('FSC', 'Figari', 'Corsica', 'France'), A('AJA', 'Ajaccio', 'Corsica', 'France'),
  // Switzerland and the Alps
  A('GVA', 'Geneva', 'Geneva', 'Switzerland'), A('ZRH', 'Zurich', 'Zurich', 'Switzerland'), A('BSL', 'EuroAirport Basel', 'Basel', 'Switzerland'),
  A('SIR', 'Sion', 'Sion', 'Switzerland', true), A('SMV', 'Samedan', 'St Moritz', 'Switzerland', true), A('INN', 'Innsbruck', 'Innsbruck', 'Austria'),
  A('SZG', 'Salzburg', 'Salzburg', 'Austria'), A('VIE', 'Vienna', 'Vienna', 'Austria'),
  // Benelux, Germany, Nordics
  A('AMS', 'Schiphol', 'Amsterdam', 'Netherlands'), A('BRU', 'Brussels', 'Brussels', 'Belgium'), A('LUX', 'Luxembourg', 'Luxembourg', 'Luxembourg'),
  A('FRA', 'Frankfurt', 'Frankfurt', 'Germany'), A('MUC', 'Munich', 'Munich', 'Germany'), A('BER', 'Berlin Brandenburg', 'Berlin', 'Germany'),
  A('HAM', 'Hamburg', 'Hamburg', 'Germany'), A('DUS', 'Düsseldorf', 'Düsseldorf', 'Germany'), A('CGN', 'Cologne Bonn', 'Cologne', 'Germany'),
  A('STR', 'Stuttgart', 'Stuttgart', 'Germany'), A('CPH', 'Copenhagen', 'Copenhagen', 'Denmark'), A('ARN', 'Arlanda', 'Stockholm', 'Sweden'),
  A('OSL', 'Gardermoen', 'Oslo', 'Norway'), A('HEL', 'Helsinki', 'Helsinki', 'Finland'), A('KEF', 'Keflavík', 'Reykjavík', 'Iceland'),
  // Central and Eastern Europe
  A('PRG', 'Václav Havel', 'Prague', 'Czech Republic'), A('BUD', 'Budapest', 'Budapest', 'Hungary'), A('WAW', 'Chopin', 'Warsaw', 'Poland'),
  A('KRK', 'Kraków', 'Kraków', 'Poland'), A('OTP', 'Henri Coandă', 'Bucharest', 'Romania'), A('SOF', 'Sofia', 'Sofia', 'Bulgaria'),
  A('BEG', 'Nikola Tesla', 'Belgrade', 'Serbia'), A('ZAG', 'Zagreb', 'Zagreb', 'Croatia'), A('LJU', 'Ljubljana', 'Ljubljana', 'Slovenia'),
  A('DBV', 'Dubrovnik', 'Dubrovnik', 'Croatia'), A('SPU', 'Split', 'Split', 'Croatia'), A('TIV', 'Tivat', 'Tivat', 'Montenegro'),
  // Spain and Portugal
  A('MAD', 'Barajas', 'Madrid', 'Spain'), A('BCN', 'El Prat', 'Barcelona', 'Spain'), A('PMI', 'Palma de Mallorca', 'Mallorca', 'Spain'),
  A('IBZ', 'Ibiza', 'Ibiza', 'Spain'), A('MAH', 'Menorca', 'Menorca', 'Spain'), A('AGP', 'Málaga', 'Málaga', 'Spain'),
  A('SVQ', 'Seville', 'Seville', 'Spain'), A('VLC', 'Valencia', 'Valencia', 'Spain'), A('BIO', 'Bilbao', 'Bilbao', 'Spain'),
  A('TFS', 'Tenerife South', 'Tenerife', 'Spain'), A('LPA', 'Gran Canaria', 'Gran Canaria', 'Spain'), A('GIB', 'Gibraltar', 'Gibraltar', 'Gibraltar'),
  A('LIS', 'Humberto Delgado', 'Lisbon', 'Portugal'), A('OPO', 'Porto', 'Porto', 'Portugal'), A('FAO', 'Faro', 'Faro', 'Portugal'),
  A('FNC', 'Madeira', 'Funchal', 'Portugal'),
  // Italy and Malta
  A('FCO', 'Fiumicino', 'Rome', 'Italy'), A('CIA', 'Ciampino', 'Rome', 'Italy'), A('LIN', 'Linate', 'Milan', 'Italy'),
  A('MXP', 'Malpensa', 'Milan', 'Italy'), A('VCE', 'Marco Polo', 'Venice', 'Italy'), A('FLR', 'Florence', 'Florence', 'Italy'),
  A('PSA', 'Pisa', 'Pisa', 'Italy'), A('BLQ', 'Bologna', 'Bologna', 'Italy'), A('NAP', 'Naples', 'Naples', 'Italy'),
  A('OLB', 'Olbia', 'Sardinia', 'Italy'), A('CAG', 'Cagliari', 'Sardinia', 'Italy'), A('CTA', 'Catania', 'Sicily', 'Italy'),
  A('PMO', 'Palermo', 'Sicily', 'Italy'), A('GOA', 'Genoa', 'Genoa', 'Italy'), A('TRN', 'Turin', 'Turin', 'Italy'),
  A('MLA', 'Malta', 'Valletta', 'Malta'),
  // Greece, Cyprus and Turkey
  A('ATH', 'Athens', 'Athens', 'Greece'), A('JMK', 'Mykonos', 'Mykonos', 'Greece'), A('JTR', 'Santorini', 'Santorini', 'Greece'),
  A('HER', 'Heraklion', 'Crete', 'Greece'), A('RHO', 'Rhodes', 'Rhodes', 'Greece'), A('CFU', 'Corfu', 'Corfu', 'Greece'),
  A('SKG', 'Thessaloniki', 'Thessaloniki', 'Greece'), A('LCA', 'Larnaca', 'Larnaca', 'Cyprus'), A('PFO', 'Paphos', 'Paphos', 'Cyprus'),
  A('IST', 'Istanbul', 'Istanbul', 'Turkey'), A('SAW', 'Sabiha Gökçen', 'Istanbul', 'Turkey'), A('BJV', 'Bodrum', 'Bodrum', 'Turkey'),
  A('DLM', 'Dalaman', 'Dalaman', 'Turkey'), A('AYT', 'Antalya', 'Antalya', 'Turkey'),
  // Middle East and the Holy Land
  A('TLV', 'Ben Gurion', 'Tel Aviv', 'Israel'), A('AMM', 'Queen Alia', 'Amman', 'Jordan'), A('AQJ', 'King Hussein', 'Aqaba', 'Jordan'),
  A('DXB', 'Dubai International', 'Dubai', 'United Arab Emirates'), A('DWC', 'Al Maktoum', 'Dubai', 'United Arab Emirates'), A('AUH', 'Zayed International', 'Abu Dhabi', 'United Arab Emirates'),
  A('DOH', 'Hamad', 'Doha', 'Qatar'), A('BAH', 'Bahrain', 'Manama', 'Bahrain'), A('KWI', 'Kuwait', 'Kuwait City', 'Kuwait'),
  A('RUH', 'King Khalid', 'Riyadh', 'Saudi Arabia'), A('JED', 'King Abdulaziz', 'Jeddah', 'Saudi Arabia'), A('MCT', 'Muscat', 'Muscat', 'Oman'),
  A('BEY', 'Beirut', 'Beirut', 'Lebanon'), A('CAI', 'Cairo', 'Cairo', 'Egypt'), A('LXR', 'Luxor', 'Luxor', 'Egypt'),
  // Africa
  A('RAK', 'Menara', 'Marrakech', 'Morocco'), A('CMN', 'Mohammed V', 'Casablanca', 'Morocco'), A('JNB', 'O. R. Tambo', 'Johannesburg', 'South Africa'),
  A('HLA', 'Lanseria', 'Johannesburg', 'South Africa', true), A('CPT', 'Cape Town', 'Cape Town', 'South Africa'), A('DUR', 'King Shaka', 'Durban', 'South Africa'),
  A('NBO', 'Jomo Kenyatta', 'Nairobi', 'Kenya'), A('WIL', 'Wilson', 'Nairobi', 'Kenya', true), A('MBA', 'Moi', 'Mombasa', 'Kenya'),
  A('ADD', 'Bole', 'Addis Ababa', 'Ethiopia'), A('KGL', 'Kigali', 'Kigali', 'Rwanda'), A('EBB', 'Entebbe', 'Kampala', 'Uganda'),
  A('DAR', 'Julius Nyerere', 'Dar es Salaam', 'Tanzania'), A('JRO', 'Kilimanjaro', 'Arusha', 'Tanzania'), A('ZNZ', 'Zanzibar', 'Zanzibar', 'Tanzania'),
  A('LOS', 'Murtala Muhammed', 'Lagos', 'Nigeria'), A('ABV', 'Nnamdi Azikiwe', 'Abuja', 'Nigeria'), A('ACC', 'Kotoka', 'Accra', 'Ghana'),
  A('LUN', 'Kenneth Kaunda', 'Lusaka', 'Zambia'), A('HRE', 'Robert Gabriel Mugabe', 'Harare', 'Zimbabwe'), A('VFA', 'Victoria Falls', 'Victoria Falls', 'Zimbabwe'),
  A('MUB', 'Maun', 'Maun', 'Botswana'), A('GBE', 'Sir Seretse Khama', 'Gaborone', 'Botswana'), A('WDH', 'Hosea Kutako', 'Windhoek', 'Namibia'),
  A('MRU', 'Sir Seewoosagur Ramgoolam', 'Mauritius', 'Mauritius'), A('SEZ', 'Seychelles', 'Mahé', 'Seychelles'),
  // Asia
  A('SIN', 'Changi', 'Singapore', 'Singapore'), A('XSP', 'Seletar', 'Singapore', 'Singapore', true), A('HKG', 'Hong Kong', 'Hong Kong', 'Hong Kong'),
  A('MFM', 'Macau', 'Macau', 'Macau'), A('PEK', 'Capital', 'Beijing', 'China'), A('PKX', 'Daxing', 'Beijing', 'China'),
  A('PVG', 'Pudong', 'Shanghai', 'China'), A('SHA', 'Hongqiao', 'Shanghai', 'China'), A('CAN', 'Baiyun', 'Guangzhou', 'China'),
  A('SZX', 'Bao’an', 'Shenzhen', 'China'), A('TPE', 'Taoyuan', 'Taipei', 'Taiwan'), A('ICN', 'Incheon', 'Seoul', 'South Korea'),
  A('GMP', 'Gimpo', 'Seoul', 'South Korea'), A('NRT', 'Narita', 'Tokyo', 'Japan'), A('HND', 'Haneda', 'Tokyo', 'Japan'),
  A('KIX', 'Kansai', 'Osaka', 'Japan'), A('CTS', 'New Chitose', 'Sapporo', 'Japan'), A('BKK', 'Suvarnabhumi', 'Bangkok', 'Thailand'),
  A('DMK', 'Don Mueang', 'Bangkok', 'Thailand'), A('HKT', 'Phuket', 'Phuket', 'Thailand'), A('USM', 'Samui', 'Koh Samui', 'Thailand'),
  A('KUL', 'Kuala Lumpur', 'Kuala Lumpur', 'Malaysia'), A('CGK', 'Soekarno–Hatta', 'Jakarta', 'Indonesia'), A('DPS', 'Ngurah Rai', 'Bali', 'Indonesia'),
  A('MNL', 'Ninoy Aquino', 'Manila', 'Philippines'), A('HAN', 'Noi Bai', 'Hanoi', 'Vietnam'), A('SGN', 'Tan Son Nhat', 'Ho Chi Minh City', 'Vietnam'),
  A('DEL', 'Indira Gandhi', 'Delhi', 'India'), A('BOM', 'Chhatrapati Shivaji Maharaj', 'Mumbai', 'India'), A('BLR', 'Kempegowda', 'Bengaluru', 'India'),
  A('MAA', 'Chennai', 'Chennai', 'India'), A('HYD', 'Rajiv Gandhi', 'Hyderabad', 'India'), A('CCU', 'Netaji Subhas Chandra Bose', 'Kolkata', 'India'),
  A('CMB', 'Bandaranaike', 'Colombo', 'Sri Lanka'), A('MLE', 'Velana', 'Malé', 'Maldives'), A('KTM', 'Tribhuvan', 'Kathmandu', 'Nepal'),
  A('DAC', 'Hazrat Shahjalal', 'Dhaka', 'Bangladesh'), A('ISB', 'Islamabad', 'Islamabad', 'Pakistan'), A('KHI', 'Jinnah', 'Karachi', 'Pakistan'),
  A('LHE', 'Allama Iqbal', 'Lahore', 'Pakistan'),
  // Australia and the Pacific
  A('SYD', 'Kingsford Smith', 'Sydney', 'Australia'), A('MEL', 'Tullamarine', 'Melbourne', 'Australia'), A('BNE', 'Brisbane', 'Brisbane', 'Australia'),
  A('PER', 'Perth', 'Perth', 'Australia'), A('ADL', 'Adelaide', 'Adelaide', 'Australia'), A('CBR', 'Canberra', 'Canberra', 'Australia'),
  A('OOL', 'Gold Coast', 'Gold Coast', 'Australia'), A('AKL', 'Auckland', 'Auckland', 'New Zealand'), A('WLG', 'Wellington', 'Wellington', 'New Zealand'),
  A('CHC', 'Christchurch', 'Christchurch', 'New Zealand'), A('ZQN', 'Queenstown', 'Queenstown', 'New Zealand'), A('NAN', 'Nadi', 'Nadi', 'Fiji'),
  // United States
  A('JFK', 'John F. Kennedy', 'New York', 'United States'), A('LGA', 'LaGuardia', 'New York', 'United States'), A('EWR', 'Newark Liberty', 'New York', 'United States'),
  A('TEB', 'Teterboro', 'New York', 'United States', true), A('HPN', 'Westchester County', 'White Plains', 'United States', true), A('HTO', 'East Hampton', 'The Hamptons', 'United States', true),
  A('BOS', 'Logan', 'Boston', 'United States'), A('BED', 'Hanscom Field', 'Boston', 'United States', true), A('ACK', 'Nantucket', 'Nantucket', 'United States'),
  A('MVY', 'Martha’s Vineyard', 'Martha’s Vineyard', 'United States'), A('PHL', 'Philadelphia', 'Philadelphia', 'United States'), A('IAD', 'Dulles', 'Washington', 'United States'),
  A('DCA', 'Reagan National', 'Washington', 'United States'), A('BWI', 'Baltimore/Washington', 'Baltimore', 'United States'), A('ATL', 'Hartsfield–Jackson', 'Atlanta', 'United States'),
  A('CLT', 'Charlotte Douglas', 'Charlotte', 'United States'), A('MIA', 'Miami', 'Miami', 'United States'), A('OPF', 'Opa-locka Executive', 'Miami', 'United States', true),
  A('FLL', 'Fort Lauderdale–Hollywood', 'Fort Lauderdale', 'United States'), A('FXE', 'Fort Lauderdale Executive', 'Fort Lauderdale', 'United States', true), A('PBI', 'Palm Beach', 'West Palm Beach', 'United States'),
  A('APF', 'Naples', 'Naples, Florida', 'United States'), A('MCO', 'Orlando', 'Orlando', 'United States'), A('TPA', 'Tampa', 'Tampa', 'United States'),
  A('ORD', 'O’Hare', 'Chicago', 'United States'), A('MDW', 'Midway', 'Chicago', 'United States'), A('PWK', 'Chicago Executive', 'Chicago', 'United States', true),
  A('DTW', 'Detroit Metropolitan', 'Detroit', 'United States'), A('MSP', 'Minneapolis–Saint Paul', 'Minneapolis', 'United States'), A('DFW', 'Dallas/Fort Worth', 'Dallas', 'United States'),
  A('DAL', 'Love Field', 'Dallas', 'United States'), A('IAH', 'George Bush Intercontinental', 'Houston', 'United States'), A('HOU', 'Hobby', 'Houston', 'United States'),
  A('AUS', 'Austin–Bergstrom', 'Austin', 'United States'), A('BNA', 'Nashville', 'Nashville', 'United States'), A('DEN', 'Denver', 'Denver', 'United States'),
  A('ASE', 'Aspen/Pitkin County', 'Aspen', 'United States'), A('EGE', 'Eagle County', 'Vail', 'United States'), A('JAC', 'Jackson Hole', 'Jackson Hole', 'United States'),
  A('SUN', 'Friedman Memorial', 'Sun Valley', 'United States'), A('BZN', 'Bozeman Yellowstone', 'Bozeman', 'United States'), A('SLC', 'Salt Lake City', 'Salt Lake City', 'United States'),
  A('PHX', 'Sky Harbor', 'Phoenix', 'United States'), A('SDL', 'Scottsdale', 'Scottsdale', 'United States', true), A('LAS', 'Harry Reid', 'Las Vegas', 'United States'),
  A('LAX', 'Los Angeles', 'Los Angeles', 'United States'), A('VNY', 'Van Nuys', 'Los Angeles', 'United States', true), A('SNA', 'John Wayne', 'Orange County', 'United States'),
  A('SAN', 'San Diego', 'San Diego', 'United States'), A('SBA', 'Santa Barbara', 'Santa Barbara', 'United States'), A('SFO', 'San Francisco', 'San Francisco', 'United States'),
  A('OAK', 'Oakland', 'Oakland', 'United States'), A('SJC', 'San José', 'San José', 'United States'), A('SEA', 'Seattle–Tacoma', 'Seattle', 'United States'),
  A('PDX', 'Portland', 'Portland', 'United States'), A('HNL', 'Daniel K. Inouye', 'Honolulu', 'United States'), A('OGG', 'Kahului', 'Maui', 'United States'),
  A('KOA', 'Kona', 'Hawaiʻi', 'United States'), A('ANC', 'Ted Stevens', 'Anchorage', 'United States'),
  // Canada
  A('YYZ', 'Pearson', 'Toronto', 'Canada'), A('YTZ', 'Billy Bishop', 'Toronto', 'Canada'), A('YUL', 'Trudeau', 'Montreal', 'Canada'),
  A('YVR', 'Vancouver', 'Vancouver', 'Canada'), A('YYC', 'Calgary', 'Calgary', 'Canada'), A('YEG', 'Edmonton', 'Edmonton', 'Canada'),
  A('YOW', 'Macdonald–Cartier', 'Ottawa', 'Canada'), A('YHZ', 'Halifax Stanfield', 'Halifax', 'Canada'), A('YWG', 'Winnipeg', 'Winnipeg', 'Canada'),
  // Mexico, Caribbean, Bermuda
  A('MEX', 'Mexico City', 'Mexico City', 'Mexico'), A('CUN', 'Cancún', 'Cancún', 'Mexico'), A('SJD', 'Los Cabos', 'Los Cabos', 'Mexico'),
  A('PVR', 'Puerto Vallarta', 'Puerto Vallarta', 'Mexico'), A('NAS', 'Lynden Pindling', 'Nassau', 'Bahamas'), A('MBJ', 'Sangster', 'Montego Bay', 'Jamaica'),
  A('KIN', 'Norman Manley', 'Kingston', 'Jamaica'), A('BGI', 'Grantley Adams', 'Barbados', 'Barbados'), A('ANU', 'V. C. Bird', 'Antigua', 'Antigua and Barbuda'),
  A('SXM', 'Princess Juliana', 'St Maarten', 'Sint Maarten'), A('SBH', 'Gustaf III', 'St Barthélemy', 'St Barthélemy'), A('PLS', 'Providenciales', 'Turks and Caicos', 'Turks and Caicos'),
  A('GCM', 'Owen Roberts', 'Grand Cayman', 'Cayman Islands'), A('BDA', 'L. F. Wade', 'Bermuda', 'Bermuda'), A('PUJ', 'Punta Cana', 'Punta Cana', 'Dominican Republic'),
  A('SJU', 'Luis Muñoz Marín', 'San Juan', 'Puerto Rico'), A('AUA', 'Queen Beatrix', 'Aruba', 'Aruba'), A('CUR', 'Hato', 'Curaçao', 'Curaçao'),
  A('UVF', 'Hewanorra', 'St Lucia', 'St Lucia'),
  // Central and South America
  A('PTY', 'Tocumen', 'Panama City', 'Panama'), A('SJO', 'Juan Santamaría', 'San José', 'Costa Rica'), A('LIR', 'Guanacaste', 'Liberia', 'Costa Rica'),
  A('BOG', 'El Dorado', 'Bogotá', 'Colombia'), A('MDE', 'José María Córdova', 'Medellín', 'Colombia'), A('LIM', 'Jorge Chávez', 'Lima', 'Peru'),
  A('SCL', 'Arturo Merino Benítez', 'Santiago', 'Chile'), A('EZE', 'Ezeiza', 'Buenos Aires', 'Argentina'), A('AEP', 'Jorge Newbery', 'Buenos Aires', 'Argentina'),
  A('GRU', 'Guarulhos', 'São Paulo', 'Brazil'), A('GIG', 'Galeão', 'Rio de Janeiro', 'Brazil'), A('MVD', 'Carrasco', 'Montevideo', 'Uruguay'),
];

/** "LHR · Heathrow, London" as stored in the travel details and shown to the team. */
export const airportLabel = (a: Airport) => `${a.code} · ${a.name}${a.city !== a.name ? `, ${a.city}` : ''}`;

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Best matches first: exact code, code prefix, city, airport name, then country. */
export function searchAirports(q: string, limit = 8): Airport[] {
  const t = norm(q.trim());
  if (!t) return [];
  const score = (a: Airport) => {
    const code = a.code.toLowerCase(), city = norm(a.city), name = norm(a.name), country = norm(a.country);
    if (code === t) return 0;
    if (code.startsWith(t)) return 1;
    if (city.startsWith(t)) return 2;
    if (name.startsWith(t)) return 3;
    if (city.includes(t) || name.includes(t)) return 4;
    if (country.startsWith(t)) return 5;
    return 9;
  };
  return AIRPORTS.map((a) => [score(a), a] as const).filter(([s]) => s < 9)
    .sort((x, y) => x[0] - y[0] || Number(!!x[1].private) - Number(!!y[1].private) || AIRPORTS.indexOf(x[1]) - AIRPORTS.indexOf(y[1]) || x[1].city.localeCompare(y[1].city) || x[1].code.localeCompare(y[1].code)).slice(0, limit).map(([, a]) => a);
}
