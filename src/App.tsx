/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from "react";
import { Search, Globe2, Users, MapPin } from "lucide-react";

// 나라 정보를 담을 형태(타입)를 정의합니다.
interface CountryData {
  name: string;
  flagUrl: string;
  capital: string;
  population: string;
  continent: string;
}

export default function App() {
  const [searchTerm, setSearchTerm] = useState("");
  const [country, setCountry] = useState<CountryData | null>(null);
  
  // 상태 관리 (loading, empty, error)
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // 자동완성용 상태
  const [allCountries, setAllCountries] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 앱 실행 시 전체 나라 목록 가져오기 (자동완성용)
  useEffect(() => {
    // name, translations(한국어 등), flags 정보만 가볍게 가져옵니다.
    fetch("https://restcountries.com/v3.1/all?fields=name,translations,flags")
      .then(res => res.json())
      .then(data => setAllCountries(data))
      .catch(err => console.error("나라 목록 불러오기 실패:", err));

    // 드롭다운 바깥쪽을 클릭하면 자동완성 목록이 닫히도록 이벤트 등록
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 입력할 때마다 자동완성 목록 업데이트
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchTerm(val);
    
    if (!val.trim()) {
      setShowSuggestions(false);
      setSuggestions([]);
      return;
    }

    const query = val.toLowerCase();
    // 영문 이름이나 다국어 이름(한국어)에 검색어가 포함되는 국가 필터링
    const matches = allCountries.filter(c => {
      const engName = c.name?.common?.toLowerCase() || "";
      const korName = c.translations?.kor?.common || "";
      return engName.includes(query) || korName.includes(query);
    }).slice(0, 6); // 한 번에 최대 6개까지만 보여줌

    setSuggestions(matches);
    setShowSuggestions(true);
  };

  // 검색을 실행하는 함수
  const searchCountry = async (termToSearch?: string) => {
    // 자동완성 항목을 클릭하면 termToSearch로 값이 들어옴
    const query = typeof termToSearch === "string" ? termToSearch : searchTerm;
    
    // 1. 입력값이 비어있으면 에러 표시 후 종료
    if (!query.trim()) {
      setError("검색어를 입력해주세요. (예: south korea)");
      setCountry(null);
      return;
    }

    setShowSuggestions(false); // 검색 시작 시 자동완성 닫기

    // 2. 데이터 가져오기 시작: 로딩 상태 켜기, 이전 상태들 초기화
    setLoading(true);
    setError(null);
    setCountry(null);
    setHasSearched(true);

    try {
      // 3. fetch를 사용해 REST Countries API 호출 (먼저 영어/기본 이름 검색)
      let response = await fetch(`https://restcountries.com/v3.1/name/${query}`);
      
      // 검색이 실패했다면 (404 등), 한국어 등 다국어 번역(translation) 엔드포인트로 재검색
      if (!response.ok) {
        response = await fetch(`https://restcountries.com/v3.1/translation/${query}`);
      }

      // 두 방법 모두 실패했을 경우 에러 발생
      if (!response.ok) {
        throw new Error("나라를 찾을 수 없습니다. 이름을 정확히 입력해주세요. (예: 대한민국)");
      }

      const data = await response.json();
      const firstResult = data[0]; // 검색어와 일치하는 여러 결과 중 첫 번째만 사용

      // 4. API 응답 데이터(JSON)에서 필요한 정보만 필터링하여 상태에 저장
      setCountry({
        // 사용한 JSON 키 설명:
        // name.common: 가장 일반적으로 불리는 나라 이름
        name: firstResult.name?.common || "이름 정보 없음",
        // flags.svg: SVG 형태의 고화질 국기 이미지 링크
        flagUrl: firstResult.flags?.svg || "",
        // capital[0]: 수도 이름. 수도가 여러 개일 수 있어 첫 번째 배열 아이템 사용
        capital: firstResult.capital ? firstResult.capital[0] : "수도 정보 없음",
        // population: 인구 수 (toLocaleString으로 천 단위 콤마 추가)
        population: firstResult.population?.toLocaleString() || "정보 없음",
        // continents[0]: 속한 대륙 이름
        continent: firstResult.continents ? firstResult.continents[0] : "정보 없음",
      });
    } catch (err: any) {
      // 5. 네트워크 문제나 404 에러 등을 캐치하여 화면에 보여주기 위해 저장
      setError(err.message || "오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      // 6. 성공하든 실패하든 로딩 상태 끄기
      setLoading(false);
    }
  };

  // 엔터키를 눌렀을 때도 검색이 되도록 하는 함수
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      searchCountry();
    }
  };

  // 자동완성 항목을 클릭했을 때 실행
  const handleSuggestionClick = (countryName: string) => {
    setSearchTerm(countryName); // 클릭한 이름으로 인풋창 업데이트
    setShowSuggestions(false);   // 목록 닫기
    searchCountry(countryName);  // 곧바로 검색 실행
  };

  return (
    <div className="min-h-screen bg-[#0a0a0b] text-[#e0e0e0] flex items-center justify-center p-8 font-sans">
      <div className="max-w-4xl w-full flex flex-col gap-10">
        
        {/* 헤더 타이틀 */}
        <header className="text-left">
          <h1 className="font-serif text-[2.5rem] italic text-[#c5a059] tracking-tight flex items-center gap-3">
            <Globe2 className="w-10 h-10 text-[#c5a059]/80" />
            나라 정보 검색
          </h1>
          <p className="text-[#888888] text-[0.9rem] mt-2">한국어 또는 영어 이름으로 나라를 검색해보세요!</p>
        </header>

        {/* 검색 영역 */}
        <div className="relative flex gap-3 w-full" ref={dropdownRef}>
          <input
            type="text"
            placeholder="대한민국, Japan, 프랑스..."
            value={searchTerm}
            onChange={handleSearchChange}
            onKeyDown={handleKeyDown}
            onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
            className="flex-1 px-5 py-4 bg-[#202024] border border-[#c5a059]/20 rounded-lg text-white text-base focus:outline-none focus:border-[#c5a059] transition-colors shadow-inner"
          />
          <button
            onClick={() => searchCountry()}
            disabled={loading}
            className="bg-[#c5a059] hover:bg-[#b08d4a] text-black px-8 py-4 rounded-lg font-bold uppercase tracking-widest text-[0.8rem] transition-colors disabled:opacity-50 flex items-center gap-2 shrink-0"
          >
            <Search className="w-5 h-5" />
            <span className="hidden sm:inline">검색</span>
          </button>

          {/* 자동완성 드롭다운 메뉴 */}
          {showSuggestions && suggestions.length > 0 && (
            <ul className="absolute z-10 top-[calc(100%+8px)] left-0 w-[calc(100%-120px)] sm:w-[calc(100%-130px)] bg-[#202024] border border-[#c5a059]/40 rounded-lg shadow-[0_15px_40px_rgba(0,0,0,0.8)] overflow-hidden">
              {suggestions.map((c, i) => {
                const engName = c.name?.common || "";
                const korName = c.translations?.kor?.common || engName;
                // 한국어 번역이 있으면 "한국어이름 (영어이름)" 형태로 보여줍니다.
                const displayName = korName !== engName ? `${korName} (${engName})` : engName;
                
                return (
                  <li 
                    key={i}
                    onClick={() => handleSuggestionClick(engName)}
                    className="px-5 py-3 flex items-center gap-4 hover:bg-[#c5a059]/20 cursor-pointer border-b border-[#c5a059]/10 last:border-none transition-colors"
                  >
                    {c.flags?.svg && (
                      <img src={c.flags.svg} alt="flag" className="w-6 h-4 object-cover rounded shadow-[0_2px_5px_rgba(0,0,0,0.5)]" />
                    )}
                    <span className="text-[#e0e0e0] font-medium break-all truncate">{displayName}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 결과 표시 영역 */}
        <div className="w-full flex flex-col items-center justify-center min-h-[250px]">
          
          {/* 상태 1: 로딩 중 */}
          {loading && (
            <div className="flex flex-col items-center text-[#c5a059] py-12">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-current mb-4"></div>
              <p className="text-[#888888]">데이터를 불러오는 중입니다...</p>
            </div>
          )}

          {/* 상태 2: 에러 발생 */}
          {!loading && error && (
            <div className="text-center p-8 bg-[#16161a] border border-[#c5a059]/20 shadow-[0_30px_60px_rgba(0,0,0,0.5)] rounded-2xl w-full">
              <p className="font-serif text-2xl italic mb-2 text-[#c5a059]">앗!</p>
              <p className="text-[#e0e0e0]">{error}</p>
            </div>
          )}

          {/* 상태 3: 검색 전 / 결과 없음 (빈 화면) */}
          {!loading && !error && !hasSearched && (
            <div className="text-center text-[#888888] py-12">
              <Globe2 className="w-16 h-16 mx-auto mb-4 opacity-20" />
              <p>아직 검색하지 않았습니다.</p>
            </div>
          )}

          {/* 상태 4: 성공적으로 데이터를 가져옴 (카드 UI) */}
          {!loading && !error && country && (
            <div className="w-full bg-[#16161a] border border-[#c5a059]/20 rounded-[20px] p-8 md:p-10 flex flex-col md:flex-row gap-8 md:gap-10 items-center shadow-[0_30px_60px_rgba(0,0,0,0.5)] animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* 국기 이미지 */}
              <div className="w-full md:w-[240px] shrink-0">
                <img 
                  src={country.flagUrl} 
                  alt={`${country.name} 국기`} 
                  className="w-full h-auto md:h-[160px] object-cover rounded-lg shadow-[0_10px_30px_rgba(0,0,0,0.3)]"
                />
              </div>
              
              {/* 상세 정보 */}
              <div className="flex flex-col gap-4 w-full">
                <h2 className="font-serif text-3xl md:text-[2.2rem] text-white mb-2">
                  {country.name}
                </h2>
                
                <div className="flex flex-col gap-3 text-[0.95rem]">
                  <div className="flex items-center">
                    <MapPin className="w-5 h-5 mr-3 text-[#c5a059]/70" />
                    <span className="text-[#c5a059] font-semibold w-20">수도</span>
                    <span className="text-[#e0e0e0]">{country.capital}</span>
                  </div>
                  <div className="flex items-center">
                    <Users className="w-5 h-5 mr-3 text-[#c5a059]/70" />
                    <span className="text-[#c5a059] font-semibold w-20">인구</span>
                    <span className="text-[#e0e0e0]">{country.population} 명</span>
                  </div>
                  <div className="flex items-center">
                    <Globe2 className="w-5 h-5 mr-3 text-[#c5a059]/70" />
                    <span className="text-[#c5a059] font-semibold w-20">대륙</span>
                    <span className="text-[#e0e0e0]">{country.continent}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
