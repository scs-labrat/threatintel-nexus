import Dashboard from './pages/Dashboard';
import Upload from './pages/Upload';
import Graph from './pages/Graph';
import Analysis from './pages/Analysis';
import Documents from './pages/Documents';
import Layout from './Layout.jsx';


export const PAGES = {
    "Dashboard": Dashboard,
    "Upload": Upload,
    "Graph": Graph,
    "Analysis": Analysis,
    "Documents": Documents,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: Layout,
};